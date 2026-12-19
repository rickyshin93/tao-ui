import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { cases, checkCoverage, docs } from './browser/cases.mjs';
import { rootDir } from './read-component-docs.mjs';

const requested = process.argv.slice(2);
checkCoverage();
const targets = requested.flatMap(
  (name) =>
    docs.find((doc) => doc.name === name || doc.displayName === name)
      ?.exports ?? [name],
);
for (const target of targets)
  assert.ok(
    cases.some((item) => item.covers.includes(target)),
    `Unknown browser target: ${target}`,
  );
const selected = targets.length
  ? cases.filter((item) => targets.some((key) => item.covers.includes(key)))
  : cases;
const logs = join(rootDir, '../../.logs');
mkdirSync(logs, { recursive: true });
const dir = mkdtempSync(join(logs, 'tao-ui-verify-'));
console.log(`Browser evidence: ${dir}`);

async function bundle(major) {
  const { outputFiles } = await build({
    absWorkingDir: rootDir,
    entryPoints: ['scripts/fixtures/verify-components.tsx'],
    bundle: true,
    write: false,
    outdir: 'out',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    alias: major === 18 ? { react: 'react18', 'react-dom': 'react-dom18' } : {},
  });
  return {
    css: outputFiles.find((f) => f.path.endsWith('.css')).text,
    js: outputFiles.find((f) => f.path.endsWith('.js')).text,
  };
}

async function exercise(browser, assets, report, { scene, covers, run }) {
  const mobile = scene === 'Select';
  const page = await browser.newPage({
    viewport: { width: mobile ? 575 : 1024, height: 800 },
    hasTouch: mobile,
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(4000);
  const result = { scene, covers, screenshots: [], errors: [] };
  report.results.push(result);
  page.on('pageerror', (e) => result.errors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') result.errors.push(msg.text());
  });
  const snapshot = async (label = scene) => {
    const file = `react${report.major}-${label}.png`;
    await page.screenshot({
      path: join(dir, file),
      animations: 'disabled',
      fullPage: true,
    });
    result.screenshots.push(file);
  };
  try {
    await page.setContent(
      `<!doctype html><html lang="en"><head><style>.customer {min-height:52px}</style></head><body data-scene="${scene}"><div id="app"></div></body></html>`,
    );
    await page.addStyleTag({ content: assets.css });
    await page.addScriptTag({ content: assets.js });
    const react = await page
      .locator('main[data-react]')
      .getAttribute('data-react');
    assert.equal(Number(react.split('.')[0]), report.major);
    report.react = react;
    await run(page, snapshot, result);
    if (!result.screenshots.length) await snapshot();
    assert.deepEqual(result.errors, []);
    result.passed = true;
    console.log(`PASS React ${react} ${covers.join(', ')}`);
  } catch (error) {
    result.passed = false;
    result.failure = error.stack;
    process.exitCode = 1;
    console.error(
      `FAIL React ${report.major} ${scene}`,
      error.message,
      result.errors,
    );
    if (!page.isClosed()) await snapshot(`${scene}-failure`);
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const major of [18, 19]) {
    const assets = await bundle(major);
    const report = { major, chrome: browser.version(), requested, results: [] };
    for (const scenario of selected)
      await exercise(browser, assets, report, scenario);
    const passed = new Set(
      report.results
        .filter((item) => item.passed)
        .flatMap((item) => item.covers),
    );
    report.components = docs
      .filter((doc) => doc.exports.every((name) => passed.has(name)))
      .map((doc) => doc.name);
    writeFileSync(
      join(dir, `react${major}.json`),
      JSON.stringify(report, null, 2),
    );
    console.log(
      `React ${report.react}: ${report.components.length}/${docs.length} components verified, ${passed.size} exports`,
    );
  }
} finally {
  await browser.close();
}
