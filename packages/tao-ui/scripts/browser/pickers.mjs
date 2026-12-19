import assert from 'node:assert/strict';
import { button, hidden, shows, text } from './helpers.mjs';

const date = (page, day) =>
  page.locator(
    `[data-tao-calendar-date="2026-11-${day}"]:not([data-tao-other-month])`,
  );
const output = (page, value) => shows(page.locator('output'), value);
async function chooseRegion(page) {
  await text(page, 'Asia').click();
  await text(page, 'Japan').click();
  await output(page, 'asia/jp');
}
export default {
  AutoComplete: async (page) => {
    const box = page.getByRole('combobox');
    await box.fill('ad');
    await text(page, 'Ada').click();
    assert.equal(await box.inputValue(), 'ada@example.com');
    await hidden(text(page, 'Ada'));
  },
  Calendar: async (page) => {
    assert.ok(await date(page, '03').isDisabled());
    await date(page, '05').click();
    await output(page, '2026-11-05');
  },
  Cascader: async (page) => {
    await page.locator('[data-tao-cascader]').click();
    await chooseRegion(page);
    await hidden(page.getByRole('menu').first());
  },
  CascaderPanel: chooseRegion,
  ColorPicker: async (page) => {
    await button(page, 'Choose color #1677ff').click();
    await button(page, 'Preset #ff0000').click();
    await output(page, '#ff0000');
    await button(page, 'Choose color #ff0000').waitFor();
  },
  DatePicker: async (page) => {
    const input = page.getByRole('combobox');
    await input.click();
    await date(page, '12').click();
    await output(page, '2026-11-12');
    assert.equal(await input.inputValue(), '2026-11-12');
    await hidden(date(page, '12'));
  },
  RangePicker: async (page) => {
    await page.getByRole('combobox').first().click();
    await date(page, '10').click();
    await date(page, '14').click();
    await output(page, '2026-11-10/2026-11-14');
  },
  TimePicker: async (page) => {
    await page.getByRole('textbox').click();
    await page.getByRole('option', { name: '14 hours', exact: true }).click();
    await button(page, 'OK').click();
    await output(page, '14:15');
  },
  TimeRangePicker: async (page) => {
    const end = page.getByRole('textbox').last();
    await end.click();
    await end.fill('17:45');
    await end.press('Enter');
    assert.ok(
      await page
        .getByRole('textbox')
        .first()
        .evaluate((node) => document.activeElement === node),
    );
    assert.equal(await page.locator('output').textContent(), '');
    await page.keyboard.press('Enter');
    await output(page, '09:15/17:45');
  },
  Mentions: async (page) => {
    const box = page.getByRole('textbox');
    await box.pressSequentially('Hi @ali');
    await text(page, 'Alice').waitFor();
    await box.press('Enter');
    assert.equal(await box.inputValue(), 'Hi @alice ');
  },
  TreeSelect: async (page) => {
    await page.getByRole('combobox').click();
    await text(page, 'Ada').click();
    await output(page, 'ada');
    await hidden(page.getByRole('tree'));
  },
};
