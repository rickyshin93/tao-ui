import { expect, test } from '@rstest/core';
import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import {
  AutoComplete,
  type AutoCompleteRef,
} from '../src/components/auto-complete/auto-complete';
import { Tree, type TreeRef } from '../src/components/tree/tree';

function measure(list: HTMLElement, row: HTMLElement) {
  Object.defineProperties(list, {
    clientHeight: { value: 100 },
    scrollHeight: { value: 450 },
  });
  list.getBoundingClientRect = () => new DOMRect(0, 40, 200, 100);
  row.getBoundingClientRect = () =>
    new DOMRect(0, 240 - list.scrollTop, 200, 25);
}

test('AutoComplete uses the typed option key and skips group headers for indexed scrolling', () => {
  const ref = createRef<AutoCompleteRef>();
  render(
    <AutoComplete
      ref={ref}
      open
      options={[
        {
          label: 'Group',
          options: [
            { key: 1, value: 'A' },
            { key: '1', value: 'B' },
          ],
        },
      ]}
    />,
  );
  const list = screen.getByRole('listbox');
  measure(list, screen.getByRole('option', { name: 'B' }));
  ref.current!.scrollTo({ key: '1', align: 'top', offset: 5 });
  expect(list.scrollTop).toBe(195);
  ref.current!.scrollTo({ index: 1, align: 'bottom', offset: 8 });
  expect(list.scrollTop).toBe(133);
  ref.current!.scrollTo({ key: '1', align: 'auto' });
  expect(list.scrollTop).toBe(133);
});

test('AutoComplete keeps custom option state with distinct numeric and textual keys', () => {
  const options = [
    { key: 1, value: 'A' },
    { key: '1', value: 'B' },
  ];
  const view = (reversed: boolean) => (
    <AutoComplete
      open
      options={reversed ? [...options].reverse() : options}
      optionRender={(row) => <input aria-label={String(row.value)} />}
    />
  );
  const { rerender } = render(view(false));
  fireEvent.change(screen.getByLabelText('A'), { target: { value: 'draft' } });
  rerender(view(true));
  expect(screen.getByLabelText('A')).toHaveValue('draft');
  expect(screen.getByLabelText('B')).toHaveValue('');
});

test('a bounded nonvirtual tree respects the same alignment and offsets as a virtual tree', () => {
  const ref = createRef<TreeRef>();
  render(
    <Tree
      ref={ref}
      height={100}
      virtual={false}
      treeData={[
        { key: 'a', title: 'A' },
        { key: 'b', title: 'B' },
      ]}
    />,
  );
  const list = screen.getByRole('tree');
  measure(list, list.querySelector<HTMLElement>('[data-tao-tree-index="1"]')!);
  ref.current!.scrollTo({ key: 'b', align: 'top', offset: 5 });
  expect(list.scrollTop).toBe(195);
  ref.current!.scrollTo({ index: 1, align: 'bottom', offset: 8 });
  expect(list.scrollTop).toBe(133);
});
