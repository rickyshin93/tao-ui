import assert from 'node:assert/strict';
import { attr, button, hidden, shows, text } from './helpers.mjs';

export default {
  Affix: async (page, snapshot) => {
    const content = page.locator('[data-tao-affix-content]');
    const initial = await text(page, 'Content').boundingBox();
    await page.evaluate(() => window.scrollTo(0, 240));
    await page.locator('[data-tao-affixed]').waitFor();
    assert.equal((await content.boundingBox()).y, 12);
    assert.equal(
      (await text(page, 'Content').boundingBox()).y + 240,
      initial.y,
    );
    await snapshot('pinned');
    await page.evaluate(() => window.scrollTo(0, 0));
    await hidden(page.locator('[data-tao-affixed]'));
    assert.ok((await content.boundingBox()).y > 12);
  },
  ScrollArea: async (page) => {
    const view = page.locator('[data-tao-scroll-viewport]');
    assert.equal((await view.boundingBox()).height, 140);
    await view.hover();
    await page.mouse.wheel(0, 1000);
    await page.waitForFunction(() => {
      const el = document.querySelector('[data-tao-scroll-viewport]');
      return (
        el.scrollTop > 0 &&
        Math.abs(el.scrollHeight - el.clientHeight - el.scrollTop) < 1 &&
        el.lastElementChild.getBoundingClientRect().bottom <=
          el.getBoundingClientRect().bottom
      );
    });
    await shows(page.locator('output'), '1');
    assert.equal(await page.evaluate(() => window.scrollY), 0);
  },
  Splitter: async (page) => {
    const handle = page.getByRole('separator');
    await page.locator('[role=separator][aria-valuenow="200"]').waitFor();
    const { x, y, width, height } = await handle.boundingBox();
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + 135, y + height / 2, { steps: 4 });
    await page.mouse.up();
    await attr(handle, 'aria-valuenow', 280);
    assert.equal(Math.round((await handle.boundingBox()).x - x), 80);
    await handle.press('ArrowLeft');
    assert.ok(Number(await handle.getAttribute('aria-valuenow')) < 280);
  },
  Masonry: async (page) => {
    const items = page.locator('[data-tao-column]');
    await items.nth(3).waitFor();
    const positions = await items.evaluateAll((els) =>
      els.map((el) => [el.dataset.taoColumn, el.offsetTop]),
    );
    assert.deepEqual(positions, [
      ['0', 0],
      ['1', 0],
      ['1', 48],
      ['0', 108],
    ]);
  },
  'List Pagination': async (page) => {
    const rows = page.locator('[data-tao-list-item]');
    assert.deepEqual(await rows.allInnerTexts(), ['Alpha', 'Beta']);
    await button(page, 'Next page').click();
    await shows(page.locator('[aria-current=page]'), '2');
    await shows(rows, 'Gamma');
    assert.ok(await button(page, 'Next page').isDisabled());
    await button(page, 'Previous page').click();
    await text(page, 'Alpha').waitFor();
  },
  Listy: async (page) => {
    const holder = page.locator('[data-tao-listy] > div').first();
    await text(page, 'Row 0').waitFor();
    assert.equal(await text(page, 'Row 249').count(), 0);
    await holder.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await text(page, 'Row 249').waitFor();
    assert.equal(await text(page, 'Row 0').count(), 0);
    assert.ok(
      (await text(page, 'Row 249').boundingBox()).y <
        (await holder.boundingBox()).y + 138,
    );
  },
  Table: async (page) => {
    const header = page.getByRole('columnheader', { name: /Score/ });
    const values = () => page.getByRole('cell').allInnerTexts();
    assert.deepEqual(await values(), ['42', '7']);
    await header.getByRole('button').click();
    await attr(header, 'aria-sort', 'ascending');
    assert.deepEqual(await values(), ['7', '42']);
    await header.getByRole('button').click();
    await attr(header, 'aria-sort', 'descending');
    assert.deepEqual(await values(), ['42', '7']);
  },
  'Tree DirectoryTree': async (page) => {
    const branch = page.getByRole('region', { name: 'Hierarchy' });
    const folder = page.getByRole('region', { name: 'Folders' });
    await branch.locator('[data-tao-tree-switcher]').first().click();
    await text(branch, 'Ada').click();
    await attr(
      branch.getByRole('treeitem', { name: 'Ada', exact: true }),
      'aria-selected',
      true,
    );
    await text(folder, 'Team').click();
    await text(folder, 'Ada').click();
    await shows(page.locator('output'), 'ada');
  },
  Transfer: async (page) => {
    const target = page.getByRole('region', { name: 'Target' });
    const source = page.getByRole('region', { name: 'Source' });
    assert.ok(
      await source.getByRole('checkbox', { name: 'Beta' }).isDisabled(),
    );
    await text(source, 'Alpha').click();
    await button(page, 'Move to target').click();
    await text(target, 'Alpha').waitFor();
    await hidden(text(source, 'Alpha'));
    await text(target, 'Alpha').click();
    await button(page, 'Move to source').click();
    await text(source, 'Alpha').waitFor();
  },
  Tabs: async (page) => {
    const first = page.getByRole('tab', { name: 'First' });
    const last = page.getByRole('tab', { name: 'Last' });
    await first.press('ArrowRight');
    await attr(last, 'aria-selected', true);
    await shows(page.getByRole('tabpanel'), 'Last panel');
    assert.ok(await last.evaluate((el) => document.activeElement === el));
    await last.press('ArrowRight');
    await shows(page.getByRole('tabpanel'), 'First panel');
  },
  Steps: async (page) => {
    const current = page.locator('[aria-current=step]');
    await text(current, 'Draft').waitFor();
    await text(page, 'Review').click();
    await text(current, 'Review').waitFor();
    await text(page, 'Send').click();
    await text(current, 'Review').waitFor();
  },
  Collapse: async (page, snapshot) => {
    const trigger = button(page, 'Details');
    const panel = text(page, 'Record body');
    await trigger.press('Enter');
    await attr(trigger, 'aria-expanded', true);
    await panel.waitFor();
    await snapshot('expanded');
    await trigger.press('Space');
    await attr(trigger, 'aria-expanded', false);
    await hidden(panel);
  },
};
