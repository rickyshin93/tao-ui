import assert from 'node:assert/strict';
import { attr, button, hidden, shows, text } from './helpers.mjs';

export default {
  'Form FormLayout FormSection FormField FormActions Input': async (page) => {
    const layout = page.locator('[data-tao-form-layout]');
    const box = await layout.boundingBox();
    assert.equal(box.x + box.width / 2, page.viewportSize().width / 2);
    assert.ok(box.width < page.viewportSize().width);
    assert.ok(
      (await text(page, 'Account').boundingBox()).y <
        (await button(page, 'Register').boundingBox()).y,
    );
    await text(page, 'Reference').click();
    assert.ok(
      await page
        .locator('#reference')
        .evaluate((el) => el === document.activeElement),
    );
    await button(page, 'Register').click();
    await text(page, 'Name required').waitFor();
    await page.getByRole('textbox', { name: /Name/ }).fill('Ada');
    await button(page, 'Register').click();
    await shows(page.locator('output'), '{"name":"Ada"}');
    await hidden(text(page, 'Name required'));
  },
  'Checkbox CheckboxGroup': async (page) => {
    await text(page, 'Apple').click();
    await text(page, 'Berry').click();
    await shows(page.locator('output'), 'a,b');
    await page.getByRole('checkbox', { name: 'Apple' }).press('Space');
    await shows(page.locator('output'), 'b');
    assert.ok(
      await page.getByRole('checkbox', { name: 'Cherry' }).isDisabled(),
    );
  },
  'Radio RadioGroup': async (page) => {
    await page.getByRole('radio', { name: 'Basic' }).press('ArrowRight');
    assert.ok(await page.getByRole('radio', { name: 'Pro' }).isChecked());
    await shows(page.locator('output'), 'c');
  },
  'HeadlessInputNumber NumberInput useNumberInput': async (page) => {
    for (const [index, label] of ['Headless', 'Alias', 'Hook'].entries()) {
      const field = page.getByLabel(label);
      const digits = `${index}1234`;
      await field.fill(digits);
      await shows(page.locator('output'), digits);
      // Controlled peers synchronize in an effect before the next edit.
      await page.waitForFunction((expected) => {
        const fields = [...document.querySelectorAll('input')];
        return (
          fields.length === 3 && fields.every((el) => el.value === expected)
        );
      }, `${index}1,234`);
      await field.press('Tab');
      assert.equal(await field.inputValue(), `${index}1,234`);
    }
  },
  InputNumber: async (page) => {
    const price = page.getByLabel('Price');
    await price.fill('9007199254740993.42');
    await price.press('Tab');
    assert.equal(await price.inputValue(), '9,007,199,254,740,993.42');
    await shows(page.locator('output'), '9007199254740993.42');
  },
  Rate: async (page) => {
    await page.getByRole('radiogroup').press('ArrowRight');
    const third = page.getByRole('radio', { name: '3 / 5' });
    await attr(third, 'aria-checked', true);
    await third.click();
    assert.equal(
      await page.locator('[role="radio"][aria-checked=true]').count(),
      0,
    );
  },
  Segmented: async (page) => {
    await page.getByRole('radio', { name: 'Day' }).press('ArrowRight');
    assert.ok(await page.getByRole('radio', { name: 'Month' }).isChecked());
  },
  Slider: async (page) => {
    const handle = page.getByRole('slider');
    await handle.press('ArrowRight');
    await attr(handle, 'aria-valuenow', 15);
    await handle.press('End');
    await handle.press('ArrowRight');
    await attr(handle, 'aria-valuenow', 20);
  },
  Switch: async (page) => {
    const control = page.getByRole('switch');
    await control.click();
    await attr(control, 'aria-checked', true);
    await control.press('Space');
    await attr(control, 'aria-checked', false);
  },
  'Tag CheckableTag': async (page) => {
    const tag = page.getByRole('checkbox', { name: 'Pinned' });
    await tag.press('Space');
    await attr(tag, 'aria-checked', true);
    await text(page, 'Draft').waitFor();
    await button(page, 'Close').click();
    await hidden(text(page, 'Draft'));
  },
  Upload: async (page) => {
    const chooser = page.waitForEvent('filechooser');
    await button(page, 'Attach').click();
    await (await chooser).setFiles({
      name: 'sample.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('file content'),
    });
    await text(page, 'sample.txt').waitFor();
    await shows(page.locator('output'), 'done');
    await button(page, 'Remove file sample.txt').click();
    await hidden(text(page, 'sample.txt'));
    await shows(page.locator('output'), 'removed');
  },
};
