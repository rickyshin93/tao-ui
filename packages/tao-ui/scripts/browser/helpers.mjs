import assert from 'node:assert/strict';

export const button = (page, name) =>
  page.getByRole('button', { name, exact: true });
export const text = (page, value) => page.getByText(value, { exact: true });
export async function shows(locator, value) {
  await locator.waitFor();
  assert.equal((await locator.innerText()).trim(), value);
}
export async function attr(locator, name, expected) {
  assert.equal(await locator.getAttribute(name), String(expected), name);
}
export const hidden = (locator) => locator.waitFor({ state: 'hidden' });
