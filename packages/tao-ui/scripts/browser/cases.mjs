import assert from 'node:assert/strict';
import { readComponentDocs } from '../read-component-docs.mjs';
import data from './data.mjs';
import display from './display.mjs';
import forms from './forms.mjs';
import overlays from './overlays.mjs';
import pickers from './pickers.mjs';
import { responsive } from './responsive.mjs';

export const docs = readComponentDocs();
export const cases = [
  { 'Select Stack Button Textarea TaoProvider': responsive },
  display,
  data,
  forms,
  overlays,
  pickers,
]
  .flatMap((group) => Object.entries(group))
  .map(([names, run]) => {
    const covers = names.split(' ');
    return { scene: covers[0], covers, run };
  });

export function checkCoverage() {
  const expected = docs.flatMap((doc) => doc.exports);
  const actual = cases.flatMap((scenario) => scenario.covers);
  assert.deepEqual(
    actual.sort(),
    expected.sort(),
    'Browser scenarios must cover every documented export exactly once',
  );
  for (const scenario of cases)
    assert.equal(typeof scenario.run, 'function', scenario.scene);
}
