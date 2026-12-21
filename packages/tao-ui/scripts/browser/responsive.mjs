import assert from 'node:assert/strict';

export async function responsive(page, snapshot, report) {
  const mobile = page.getByRole('button', { name: 'City' });
  await mobile.waitFor();
  const layout = await page.evaluate(() => {
    const rect = (s) => document.querySelector(s).getBoundingClientRect();
    const textarea = document.querySelector('[data-tao-textarea] textarea');
    const counter = rect('[data-tao-input-count]');
    const field = textarea.getBoundingClientRect();
    return {
      width: window.innerWidth,
      direction: getComputedStyle(document.querySelector('[data-tao-stack]'))
        .flexDirection,
      touch: matchMedia('(pointer: coarse)').matches,
      height: rect('[data-tao-button]').height,
      custom: rect('.customer').height,
      countInset: field.right - counter.right,
      counterInPadding:
        counter.left >=
          field.right - parseFloat(getComputedStyle(textarea).paddingRight) &&
        counter.bottom <= field.bottom,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  report.buttonSpinner = await page.evaluate(() => {
    const animation = (label) => {
      const button = [...document.querySelectorAll('[data-tao-button]')].find(
        (el) => el.textContent?.includes(label),
      );
      const spinner = button?.querySelector('[data-tao-button-spinner]');
      return spinner ? getComputedStyle(spinner).animationName : null;
    };
    return { idle: animation('Icon'), loading: animation('Busy') };
  });
  report.mobile = layout;
  await snapshot('mobile');
  assert.deepEqual(report.buttonSpinner, {
    idle: 'none',
    loading: 'tao-button-spin',
  });
  assert.equal(layout.direction, 'column');
  assert.equal(layout.touch, true);
  assert.ok(layout.height >= 44, 'Touch button is shorter than 44px');
  assert.equal(
    layout.custom,
    52,
    'Unlayered consumer CSS must override component styles',
  );
  assert.ok(
    layout.countInset >= 0 && layout.counterInPadding,
    'Textarea counter escaped its reserved space',
  );
  assert.ok(layout.overflow <= 0, 'Mobile layout overflows');

  await page.getByRole('button', { name: 'Save' }).click();
  assert.ok(await page.getByRole('button', { name: 'Saved' }).isDisabled());
  const notes = page.getByRole('textbox', { name: 'Notes' });
  await notes.fill('Archive');
  assert.equal(await page.locator('[data-tao-input-count]').innerText(), '7');
  await page.locator('[data-tao-input-clear]').click();
  assert.equal(await notes.inputValue(), '');
  await mobile.click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Done' }).waitFor();
  await dialog.getByRole('button', { name: 'Oslo' }).click();
  await page.evaluate(() => window.renderLocale('zhCN'));
  await dialog.getByRole('button', { name: '完成' }).waitFor();
  const search = dialog.getByLabel('搜索选项');
  await search.fill('Os');
  await page.setViewportSize({ width: 576, height: 800 });
  await page
    .locator('[data-tao-stack][data-tao-direction="horizontal"]')
    .waitFor({ state: 'attached' });
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  const confirm = dialog.getByRole('button', { name: '完成' });
  report.draft = {
    confirmInView: await confirm.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return (
        rect.top >= 0 &&
        rect.bottom <= innerHeight &&
        rect.left >= 0 &&
        rect.right <= innerWidth
      );
    }),
    query: await search.inputValue(),
    focused: await search.evaluate((el) => el === document.activeElement),
    selected: await dialog
      .getByRole('button', { name: 'Oslo' })
      .getAttribute('aria-pressed'),
    committed: await page.locator('output').textContent(),
  };
  assert.deepEqual(report.draft, {
    confirmInView: true,
    query: 'Os',
    focused: true,
    selected: 'true',
    committed: '',
  });
  await snapshot('draft');
  await page.evaluate(() => window.renderLocale('arEG'));
  const done = dialog.getByRole('button', { name: 'تم', exact: true });
  await done.waitFor();
  report.portal = await dialog.evaluate((el) => ({
    direction: getComputedStyle(el).direction,
    title: el.querySelector('[data-tao-drawer-title]').textContent,
    width: el.getBoundingClientRect().width,
  }));
  assert.equal(report.portal.direction, 'rtl');
  assert.equal(report.portal.title, 'اختيار');
  assert.ok(report.portal.width <= 576);
  await snapshot('rtl');
  await done.click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await page.locator('output').textContent(), '["osl"]');
  await page.evaluate(() => window.renderLocale('enUS'));
  const desktop = page.getByRole('combobox', { name: 'City' });
  await desktop.click();
  await page.getByRole('option', { name: 'Tokyo' }).click();
  report.committed = JSON.parse(await page.locator('output').textContent());
  assert.deepEqual(report.committed, ['osl', 'tyo']);
  report.desktop = await page.locator('[data-tao-stack]').evaluate((el) => ({
    width: window.innerWidth,
    direction: getComputedStyle(el).flexDirection,
  }));
  assert.deepEqual(report.desktop, { width: 576, direction: 'row' });
  await desktop.press('Escape');
  await page
    .getByRole('option', { name: 'Tokyo' })
    .waitFor({ state: 'hidden' });
  await snapshot('desktop');
}
