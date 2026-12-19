import assert from 'node:assert/strict';
import { attr, button, hidden, shows, text } from './helpers.mjs';

async function selectAction(page) {
  const option = page.getByRole('menuitem', { name: 'Paste' });
  await attr(option, 'aria-disabled', true);
  await page.getByRole('menuitem', { name: 'Copy' }).click();
  await shows(page.locator('output'), 'copy');
  await hidden(page.getByRole('menu'));
}

export default {
  App: async (page) => {
    await button(page, 'Notify').click();
    await text(page, 'Request complete').waitFor();
    await button(page, 'Dismiss').click();
    await hidden(text(page, 'Request complete'));
  },
  ContextMenu: async (page) => {
    await text(page, 'Right click').click({ button: 'right' });
    await selectAction(page);
  },
  Dropdown: async (page) => {
    await button(page, 'Menu').click();
    await selectAction(page);
  },
  Drawer: async (page, snapshot) => {
    const opener = button(page, 'Show details');
    await opener.click();
    const dialog = page.getByRole('dialog', { name: 'Details' });
    await dialog.getByRole('textbox').fill('Draft');
    await snapshot();
    await page.keyboard.press('Escape');
    await hidden(dialog);
    await opener.and(page.locator(':focus')).waitFor();
  },
  Modal: async (page, snapshot) => {
    const opener = button(page, 'Edit');
    const dialog = page.getByRole('dialog', { name: 'Changes' });
    await opener.click();
    await button(dialog, 'Cancel').click();
    await hidden(dialog);
    await shows(page.locator('output'), '0');
    await opener.and(page.locator(':focus')).waitFor();
    await opener.click();
    await dialog.waitFor();
    await snapshot();
    await button(dialog, 'OK').click();
    await hidden(dialog);
    await shows(page.locator('output'), '1');
    await opener.and(page.locator(':focus')).waitFor();
  },
  FloatButton: async (page) => {
    await button(page, 'Actions').click();
    await button(page, 'Add').click();
    await shows(page.locator('output'), 'Added');
  },
  Popconfirm: async (page) => {
    for (const [choice, value] of [
      ['Cancel', 'Cancelled'],
      ['OK', 'Confirmed'],
    ]) {
      await button(page, 'Delete').click();
      await text(page, 'Delete item?').waitFor();
      await button(page, choice).click();
      await shows(page.locator('output'), value);
      await hidden(text(page, 'Delete item?'));
    }
  },
  Popover: async (page, snapshot) => {
    await button(page, 'Help me').click();
    await text(page, 'Instructions').waitFor();
    await snapshot();
    await page.keyboard.press('Escape');
    await hidden(text(page, 'Instructions'));
  },
  'Sonner toast': async (page, snapshot) => {
    await button(page, 'Export').click();
    await text(page, 'Export ready').waitFor();
    await snapshot();
    await button(page, 'Close notification').click();
    await hidden(text(page, 'Export ready'));
  },
  Tooltip: async (page, snapshot) => {
    await page.keyboard.press('Tab');
    const tip = page.getByRole('tooltip');
    await tip.waitFor();
    assert.match(await tip.textContent(), /Keyboard tip/);
    await snapshot();
    await page.keyboard.press('Escape');
    await hidden(tip);
  },
  Tour: async (page, snapshot) => {
    await button(page.getByRole('dialog', { name: 'Start' }), 'Next').click();
    const review = page.getByRole('dialog', { name: 'Review' });
    await review.waitFor();
    await snapshot();
    await button(review, 'Done').click();
    await hidden(review);
    await shows(page.locator('output'), 'Finished');
  },
};
