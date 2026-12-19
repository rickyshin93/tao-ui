import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import test from 'node:test';
import postcss from 'postcss';
import ts from 'typescript-compiler';
import { checkCoverage } from './browser/cases.mjs';
import { rootDir } from './read-component-docs.mjs';

test(
  'browser scenarios cover every registered component export',
  checkCoverage,
);

const labels = new Set([
  'aria-label',
  'aria-description',
  'title',
  'alt',
  'placeholder',
]);
const hasWords = (text) =>
  /\p{L}/u.test(text.replace(/&(?:\w+|#\d+|#x[\da-f]+);/gi, ''));

function literalLabel(node) {
  if (!node) return false;
  if (ts.isStringLiteralLike(node)) return hasWords(node.text);
  if (ts.isTemplateExpression(node)) {
    return (
      hasWords(node.head.text) ||
      node.templateSpans.some((part) => hasWords(part.literal.text))
    );
  }
  if (ts.isJsxExpression(node) || ts.isParenthesizedExpression(node)) {
    return literalLabel(node.expression);
  }
  if (ts.isConditionalExpression(node)) {
    return literalLabel(node.whenTrue) || literalLabel(node.whenFalse);
  }
  if (
    ts.isBinaryExpression(node) &&
    [
      ts.SyntaxKind.QuestionQuestionToken,
      ts.SyntaxKind.BarBarToken,
      ts.SyntaxKind.AmpersandAmpersandToken,
    ].includes(node.operatorToken.kind)
  ) {
    return literalLabel(node.right);
  }
  return false;
}

function checkSource(file, text) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const issues = [];
  function report(node, rule) {
    const { line } = source.getLineAndCharacterOfPosition(
      node.getStart(source),
    );
    issues.push(`${file}:${line + 1} ${rule}`);
  }

  const isEntry = file === 'src/index.tsx' || file.startsWith('src/entries/');
  for (const statement of source.statements) {
    const specifier = statement.moduleSpecifier?.text;
    if (specifier?.startsWith('@rc-component/')) {
      report(
        statement,
        'imports: tao-ui does not depend on @rc-component packages',
      );
    }
    if (!isEntry) continue;
    const directive =
      ts.isExpressionStatement(statement) &&
      ts.isStringLiteral(statement.expression) &&
      statement.expression.text === 'use client';
    const reexport =
      ts.isExportDeclaration(statement) &&
      specifier &&
      !/\.css(?:[?#]|$)/i.test(specifier);
    if (!directive && !reexport) {
      report(
        statement,
        'barrel: only re-exports and the use client directive belong in public entries',
      );
    }
  }

  function visit(node) {
    if (
      ts.isJsxAttribute(node) &&
      labels.has(node.name.getText(source)) &&
      literalLabel(node.initializer)
    ) {
      report(
        node,
        `locale: use the provider or caller for ${node.name.getText(source)}`,
      );
    }
    if (
      (ts.isJsxText(node) && hasWords(node.text)) ||
      (ts.isJsxExpression(node) &&
        !ts.isJsxAttribute(node.parent) &&
        literalLabel(node))
    ) {
      report(node, 'locale: use the provider or caller for visible text');
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return issues;
}

function checkStyles(file, text) {
  const issues = [];
  const css = postcss.parse(text, { from: file });
  for (const node of css.nodes) {
    if (node.type === 'comment') continue;
    if (
      node.type === 'atrule' &&
      node.name === 'import' &&
      /^["']\.\/[^/]+\.css["']$/.test(node.params)
    )
      continue;
    if (
      node.type === 'atrule' &&
      node.name === 'layer' &&
      node.params === 'components' &&
      node.nodes
    )
      continue;
    issues.push(
      `${file}:${node.source.start.line} layer: wrap component and layout rules in @layer components`,
    );
  }
  return issues;
}

test('public entry points, layout styles and localized component copy', () => {
  const src = join(rootDir, 'src');
  const files = ts.sys.readDirectory(src, ['.tsx', '.ts', '.css'], undefined, [
    'index.tsx',
    'entries/**/*',
    'components/**/*',
    'layouts/**/*',
  ]);
  const issues = [];
  for (const path of files) {
    const file = relative(rootDir, path).split(sep).join('/');
    const text = readFileSync(path, 'utf8');
    issues.push(
      ...(file.endsWith('.css')
        ? checkStyles(file, text)
        : checkSource(file, text)),
    );
  }
  assert.ok(
    files.some((path) => relative(src, path) === 'index.tsx'),
    'No public index found',
  );
  assert.equal(issues.length, 0, issues.join('\n'));
  const pkg = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8'));
  assert.deepEqual(pkg.sideEffects, ['**/*.css']);
  assert.deepEqual(
    Object.keys(pkg.dependencies).filter((name) =>
      name.startsWith('@rc-component/'),
    ),
    [],
  );
});

test('entry points reject side effects and components reject rc imports', () => {
  assert.equal(
    checkSource(
      'src/components/demo/demo.tsx',
      "import Picker from '@rc-component/picker';",
    ).length,
    1,
  );
  assert.equal(
    checkSource('src/entries/demo.ts', "import './demo.css';").length,
    1,
  );
  assert.equal(
    checkSource('src/index.tsx', "export * from './demo.css';").length,
    1,
  );
  assert.equal(
    checkSource('src/index.tsx', "export { Demo } from './demo';").length,
    0,
  );
});

test('a valid layer does not hide unlayered siblings or a different layer', () => {
  const css =
    '@layer components { .ok {} }\n@media (width < 576px) { .leak {} }\n@layer tao { .other {} }';
  assert.equal(checkStyles('stack.css', css).length, 2);
});

test('localized labels allow consumer content and ignore keys and conditions', () => {
  const file = 'src/components/demo/demo.tsx';
  const good =
    '<div title={typeof label === "string" ? label : undefined} aria-label={props["aria-label"] ?? locale.close}>{children}</div>';
  const bad = `<div title="详情" aria-label={label ?? "Close"}><input placeholder={\`Search \${name}\`}/>保存{"Cancel"}</div>`;
  assert.deepEqual(checkSource(file, good), []);
  assert.equal(checkSource(file, bad).length, 5);
});
