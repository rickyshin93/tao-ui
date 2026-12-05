import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rspack } from '@rspack/core';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const packageJson = JSON.parse(
  readFileSync(join(root, 'package.json'), 'utf8'),
);
const buttonEntry = Bun.resolveSync(`${packageJson.name}/button`, root);
const inputEntry = Bun.resolveSync(`${packageJson.name}/input`, root);
const providerEntry = Bun.resolveSync(`${packageJson.name}/provider`, root);
const formEntry = Bun.resolveSync(`${packageJson.name}/form`, root);
const themeCssExport = Bun.resolveSync(`${packageJson.name}/theme.css`, root);
const controlCssExport = Bun.resolveSync(
  `${packageJson.name}/control.css`,
  root,
);
assert.equal(
  themeCssExport,
  join(root, 'dist/theme/theme.css'),
  'theme.css export resolves',
);
assert.equal(
  controlCssExport,
  join(root, 'dist/theme/control.css'),
  'control.css export resolves',
);
for (const locale of [
  'en-US',
  'zh-CN',
  'zh-TW',
  'ja-JP',
  'ko-KR',
  'fr-FR',
  'de-DE',
  'es-ES',
  'it-IT',
  'pt-BR',
  'ru-RU',
  'ar-EG',
  'hi-IN',
  'tr-TR',
  'id-ID',
  'th-TH',
  'vi-VN',
]) {
  const entry = Bun.resolveSync(`${packageJson.name}/locale/${locale}`, root);
  assert.ok(
    entry.startsWith(join(root, 'dist/locales/')),
    `${locale}: built locale entry`,
  );
  assert.ok(
    existsSync(entry.replace(/\.js$/, '.d.ts')),
    `${locale}: public locale types`,
  );
  const dictionary = await import(entry);
  assert.equal(
    dictionary.default.numberLocale,
    locale,
    `${locale}: regional identifier`,
  );
  assert.equal(
    typeof dictionary.default.messages.itemCount,
    'function',
    `${locale}: localized counts`,
  );
}
const manifestEntry = Bun.resolveSync(
  `${packageJson.name}/component-manifest.json`,
  root,
);
assert.equal(
  JSON.parse(readFileSync(manifestEntry, 'utf8')).packageName,
  packageJson.name,
  'Public JSON metadata',
);
for (const component of JSON.parse(readFileSync(manifestEntry, 'utf8'))
  .components) {
  const entry =
    { 'tao-provider': 'provider', 'headless-input-number': 'number-input' }[
      component.name
    ] ?? component.name;
  const exports = await import(`${packageJson.name}/${entry}`);
  for (const name of component.exports)
    assert.ok(name in exports, `${entry}: documented export ${name}`);
}

for (const file of readdirSync(join(root, 'src/entries'))) {
  const name = file.replace(/\.tsx?$/, '');
  const entry = Bun.resolveSync(`${packageJson.name}/${name}`, root);
  assert.ok(
    entry.startsWith(join(root, 'dist/entries/')),
    `${name}: built entry`,
  );
  assert.ok(
    readFileSync(entry, 'utf8').includes('"use client"'),
    `${name}: client boundary`,
  );
  assert.ok(
    existsSync(entry.replace(/\.js$/, '.d.ts')),
    `${name}: public types`,
  );
}

async function bundleCss(entrypoints) {
  const result = await Bun.build({
    entrypoints,
    target: 'browser',
    format: 'esm',
    minify: true,
    external: ['react', 'react-dom', 'react/jsx-runtime', 'react-dom/client'],
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  assert.ok(result.success, result.logs.map(String).join('\n'));
  return (
    await Promise.all(
      result.outputs
        .filter((file) => file.path.endsWith('.css'))
        .map((file) => file.text()),
    )
  ).join('\n');
}

const buttonCss = await bundleCss([buttonEntry]);
const inputCss = await bundleCss([inputEntry]);
const providerCss = await bundleCss([providerEntry]);
const formCss = await bundleCss([formEntry]);
assert.match(
  formCss,
  /\[data-tao-form-error\]\{[^}]*color:var\(--tao-form-field-error-color,var\(--tao-error\)\)/,
  'Form subpath includes shared error colors',
);
assert.match(
  formCss,
  /\[data-tao-required\]\{[^}]*color:var\(--tao-form-field-label-required-mark-color,var\(--tao-error\)\)/,
  'Form subpath includes required mark colors',
);
const rootCss = await bundleCss([join(root, packageJson.exports['.'].import)]);
assert.ok(
  buttonCss.includes('--tao-color-primary'),
  'Button includes theme tokens',
);
assert.ok(
  !buttonCss.includes('data-tao-control'),
  'Button excludes form control styles',
);
assert.ok(
  inputCss.includes('data-tao-control'),
  'Input includes shared control styles',
);
assert.ok(buttonCss.includes('data-tao-button'), 'Button includes its styles');
assert.ok(
  !buttonCss.includes('data-tao-table'),
  'Button excludes Table styles',
);
assert.ok(
  !buttonCss.includes('data-tao-select'),
  'Button excludes Select styles',
);
assert.ok(
  providerCss.includes('--tao-color-primary'),
  'Provider includes theme tokens',
);
assert.ok(
  !providerCss.includes('data-tao-control'),
  'Provider excludes form control styles',
);
assert.ok(
  !providerCss.includes('data-tao-table'),
  'Provider excludes Table styles',
);
assert.ok(
  rootCss.includes('data-tao-table'),
  'Root entry retains existing styles',
);
assert.ok(
  buttonCss.length < rootCss.length / 2,
  'Component import reduces CSS',
);

// Verify pure-barrel CSS tree-shaking under Rspack for root entry imports.
const treeShakeDir = join(tmpdir(), `tao-ui-treeshake-${process.pid}`);
rmSync(treeShakeDir, { recursive: true, force: true });
mkdirSync(treeShakeDir, { recursive: true });
const treeShakeEntry = join(treeShakeDir, 'entry.js');
writeFileSync(
  treeShakeEntry,
  `import { Button } from ${JSON.stringify(join(root, packageJson.exports['.'].import))}; console.log(Button);`,
);
const rspackCssModules = await new Promise((resolve, reject) => {
  rspack(
    {
      mode: 'production',
      entry: treeShakeEntry,
      output: { path: join(treeShakeDir, 'out'), filename: 'bundle.js' },
      externals: {
        react: 'React',
        'react-dom': 'ReactDOM',
        'react/jsx-runtime': 'jsxRuntime',
      },
      experiments: { css: true },
      optimization: { usedExports: true, sideEffects: true },
    },
    (error, stats) => {
      if (error) return reject(error);
      const info = stats.toJson({ modules: true });
      resolve(
        info.modules
          .filter((mod) => mod.name?.endsWith('.css'))
          .map((mod) => basename(mod.name))
          .sort(),
      );
    },
  );
});
rmSync(treeShakeDir, { recursive: true, force: true });
assert.deepEqual(
  rspackCssModules,
  ['button.css', 'theme.css'],
  'Root entry tree-shakes unused component CSS in Rspack',
);

const ssrBuild = await Bun.build({
  entrypoints: [join(root, 'scripts/fixtures/package-ssr.tsx')],
  target: 'node',
  format: 'esm',
  external: ['react', 'react-dom', 'react-dom/*', 'react/jsx-runtime'],
});
assert.ok(ssrBuild.success, ssrBuild.logs.map(String).join('\n'));
const ssrBundle = ssrBuild.outputs.find((file) => file.path.endsWith('.js'));
assert.ok(ssrBundle, 'Node SSR bundle exists');
const ssr = spawnSync('node', ['--input-type=module'], {
  cwd: root,
  input: await ssrBundle.text(),
  encoding: 'utf8',
});
assert.equal(ssr.status, 0, `Built package SSR failed:\n${ssr.stderr}`);
process.stdout.write(ssr.stdout);
console.log(
  `Package exports passed; Button CSS ${buttonCss.length} bytes, root CSS ${rootCss.length} bytes.`,
);
