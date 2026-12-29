import assert from 'node:assert/strict';
import { attr, button, hidden, shows, text } from './helpers.mjs';

export default {
  'Badge Avatar': async (page) => {
    const avatar = page.locator('[data-tao-avatar]');
    await shows(avatar, 'Ada');
    const box = await avatar.boundingBox();
    assert.deepEqual([box.width, box.height], [48, 48]);
    await attr(text(page, '99+'), 'title', 101);
    await button(page, 'Read all').click();
    await hidden(page.locator('[data-tao-badge-indicator]'));
    await shows(avatar, 'Ada');
  },
  BorderBeam: async (page) => {
    const beams = page.locator('[data-tao-border-beam]');
    await beams.nth(1).waitFor({ state: 'attached' });
    assert.equal(await beams.count(), 2);
    const host = button(page, 'Open');
    assert.equal(
      await host.evaluate((el) => getComputedStyle(el).position),
      'relative',
    );
    await host.click();
    await button(page, 'Opened').waitFor();
  },
  'Card Descriptions Divider Timeline': async (page, snapshot) => {
    await attr(page.getByRole('cell', { name: 'Team' }), 'colspan', 3);
    await text(page, 'Ada').waitFor();
    await snapshot('card-details');
    await page.getByRole('tab', { name: 'History' }).click();
    await hidden(text(page, 'Ada'));
    await shows(page.getByRole('separator'), 'Activity');
    const entries = page.getByRole('listitem');
    assert.deepEqual(await entries.allInnerTexts(), ['Created', 'Approved']);
    assert.ok(
      (await entries.first().boundingBox()).y <
        (await entries.last().boundingBox()).y,
    );
    await snapshot('card-history');
  },
  'Alert Result': async (page, snapshot) => {
    await page
      .locator('[data-tao-result][data-tao-status="success"]')
      .waitFor();
    await text(page, 'Draft saved').waitFor();
    await button(page, 'Send').click();
    const alert = page.getByRole('alert');
    await text(alert, 'Submitted').waitFor();
    await snapshot('alert');
    await button(alert, 'Close').click();
    await hidden(alert);
  },
  'Skeleton Spinner Empty': async (page) => {
    await page.getByRole('status', { name: 'Retrieving' }).waitFor();
    await page.locator('[data-tao-skeleton][aria-busy=true]').waitFor();
    assert.equal(await text(page, 'No data').count(), 0);
    await button(page, 'Finish').click();
    await hidden(page.getByRole('status'));
    await hidden(page.locator('[data-tao-skeleton]'));
    await text(page, 'No data').waitFor();
    await page.evaluate(() => window.renderLocale('zhCN'));
    await text(page, '暂无数据').waitFor();
  },
  'Progress Statistic': async (page) => {
    const bar = page.getByRole('progressbar', { name: 'Import' });
    await attr(bar, 'aria-valuenow', 37);
    await button(page, 'Finish').click();
    await text(page, '100%').waitFor();
    await attr(bar, 'aria-valuenow', 100);
    assert.equal(
      await page.locator('[data-tao-statistic-value]').textContent(),
      '12,345,678,901,234,567,890.98',
    );
  },
  QRCode: async (page) => {
    const svg = page.getByRole('img', { name: 'Contact code' });
    const code = svg.locator('path:last-of-type');
    const original = await code.getAttribute('d');
    assert.ok(original);
    await button(page, 'Replace').click();
    assert.ok(await code.getAttribute('d'));
    assert.notEqual(await code.getAttribute('d'), original);
    const box = await svg.boundingBox();
    assert.ok(box.width > 0 && box.width === box.height);
  },
  Watermark: async (page) => {
    const mark = page.locator('[data-tao-watermark-mark]');
    await mark.waitFor();
    const tile = await mark.evaluate(
      (el) => getComputedStyle(el).backgroundImage,
    );
    assert.match(tile, /data:image/);
    await mark.evaluate((el) => el.remove());
    await shows(page.locator('output'), '1');
    await mark.waitFor();
    assert.equal(
      await mark.evaluate((el) => getComputedStyle(el).backgroundImage),
      tile,
    );
  },
  'Image ImagePreviewGroup': async (page, snapshot) => {
    const preview = page.locator('[data-tao-image-preview-img]');
    const src = await button(page, 'Teal').locator('img').getAttribute('src');
    await button(page, 'Teal').click();
    await preview.waitFor();
    await attr(preview, 'src', src);
    await page.keyboard.press('ArrowRight');
    await attr(
      preview,
      'src',
      await page.locator('[data-tao-image] img[alt=Navy]').getAttribute('src'),
    );
    await snapshot('gallery');
    await page.keyboard.press('Escape');
    await hidden(preview);
  },
  Carousel: async (page) => {
    const active = page.locator('[data-tao-carousel] [aria-hidden="false"]');
    const viewport = page.locator('[data-tao-carousel] .slick-list');
    await shows(active, 'Sun');
    assert.equal((await viewport.boundingBox()).height, 84);
    await button(page, 'Next').click();
    await shows(active, 'Moon');
    assert.equal((await viewport.boundingBox()).height, 186);
    await button(page, 'Previous').click();
    await shows(active, 'Sun');
    await attr(viewport, 'tabindex', 0);
    await viewport.press('ArrowRight');
    await shows(active, 'Moon');
    await viewport.press('ArrowLeft');
    await shows(active, 'Sun');
    assert.equal((await viewport.boundingBox()).height, 84);
  },
  Breadcrumb: async (page) => {
    await shows(page.locator('[aria-current=page]'), 'Current');
    const link = page.getByRole('link', { name: 'Projects' });
    await attr(link, 'href', '#projects');
    await link.click();
    assert.equal(await page.evaluate(() => location.hash), '#projects');
  },
};
