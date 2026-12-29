import { expect, rs, test } from '@rstest/core';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Transfer } from '../../src/components/transfer/transfer';

test('only visible rows render, while shift and select all span enabled pages', async () => {
  const records = Array.from({ length: 9 }, (_, key) => ({
    key,
    title: `Item ${key}`,
    disabled: key === 2,
  }));
  const row = rs.fn((item: (typeof records)[number]) => item.title);
  const select = rs.fn();
  render(
    <Transfer
      dataSource={records}
      targetKeys={[6, 7, 8]}
      render={row}
      showSearch
      pagination={{ pageSize: 2, simple: false }}
      onSelectChange={select}
    />,
  );
  const source = within(screen.getByRole('region', { name: 'Source' }));
  expect(row.mock.calls.map(([item]) => item.key)).toEqual([0, 1, 6, 7]);
  row.mockClear();
  fireEvent.click(source.getByRole('checkbox', { name: 'Item 1' }));
  expect(row).not.toHaveBeenCalled();
  fireEvent.click(source.getByRole('button', { name: 'Page 3' }));
  expect(row.mock.calls.map(([item]) => item.key)).toEqual([4, 5]);
  fireEvent.click(source.getByRole('checkbox', { name: 'Item 4' }), {
    shiftKey: true,
  });
  expect(select).toHaveBeenLastCalledWith([1, 3, 4], []);
  await userEvent.click(
    screen.getByRole('button', { name: 'Selection actions Source' }),
  );
  fireEvent.click(screen.getByRole('menuitem', { name: 'Select all' }));
  expect(select).toHaveBeenLastCalledWith([1, 3, 4, 0, 5], []);
});

test('ordinary toggles skip off-page records and reordering resets the shift range', () => {
  let offPageReads = 0;
  const records = Array.from({ length: 100 }, (_, key) => ({
    key,
    title: `Item ${key}`,
    get disabled() {
      if (key >= 4) offPageReads++;
      return false;
    },
  }));
  const onSelectChange = rs.fn();
  const view = (dataSource: typeof records) => (
    <Transfer
      dataSource={dataSource}
      pagination={{ pageSize: 4 }}
      onSelectChange={onSelectChange}
    />
  );
  const { rerender } = render(view(records));
  const item = (key: number) =>
    screen.getByRole('checkbox', { name: `Item ${key}` });
  offPageReads = 0;
  fireEvent.click(item(0));
  expect(offPageReads).toBe(0);
  rerender(view([records[0], records[2], records[1], ...records.slice(3)]));
  fireEvent.click(item(3), { shiftKey: true });
  expect(onSelectChange).toHaveBeenLastCalledWith([0, 3], []);
});

test('pagination searches off-page render values and reuses them between queries', () => {
  const records = Array.from({ length: 6 }, (_, key) => ({ key }));
  const row = rs.fn(({ key }: { key: number }) => ({
    label: <b>Item {key}</b>,
    value: `token-${key}`,
  }));
  render(
    <Transfer
      dataSource={records}
      render={row}
      pagination={{ pageSize: 2 }}
      showSearch
    />,
  );
  const source = within(screen.getByRole('region', { name: 'Source' }));
  const input = source.getByRole('textbox', { name: /Source Search/ });
  fireEvent.change(input, { target: { value: 'token-5' } });
  expect(source.getByText('Item 5')).toBeInTheDocument();
  row.mockClear();
  fireEvent.change(input, { target: { value: 'token-4' } });
  expect(source.getByText('Item 4')).toBeInTheDocument();
  expect(row).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: '' } });
  expect(source.getAllByRole('checkbox')).toHaveLength(2);
  expect(source.getByText('Item 0')).toBeInTheDocument();
});

test('a custom Transfer.List gets all matches while its page action stays local', async () => {
  const onItemSelectAll = rs.fn();
  render(
    <Transfer.List
      prefixCls="list"
      classNames={{}}
      styles={{}}
      titleText="Results"
      direction="left"
      searchPlaceholder="Search"
      itemUnit="item"
      itemsUnit="items"
      dataSource={[{ key: 0 }, { key: 1 }, { key: 2 }]}
      checkedKeys={[]}
      pagination={{ pageSize: 1 }}
      showSearch={{ defaultValue: 'item' }}
      render={({ key }) => `item-${key}`}
      renderList={({ filteredRenderItems }) =>
        filteredRenderItems.map(({ renderedText }) => renderedText).join(', ')
      }
      handleFilter={() => {}}
      handleClear={() => {}}
      onItemSelect={() => {}}
      onItemSelectAll={onItemSelectAll}
      onScroll={() => {}}
    />,
  );
  expect(screen.getByText('item-0, item-1, item-2')).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', { name: 'Selection actions Results' }),
  );
  fireEvent.click(
    screen.getByRole('menuitem', { name: 'Select current page' }),
  );
  expect(onItemSelectAll).toHaveBeenCalledExactlyOnceWith([0], true);
});

test('the size changer can override a configured Transfer page size', async () => {
  const records = Array.from({ length: 22 }, (_, index) => ({
    key: index,
    title: `Item ${index + 1}`,
  }));
  const view = render(
    <Transfer
      dataSource={records}
      pagination={{ pageSize: 5, simple: false, showSizeChanger: true }}
    />,
  );
  const source = within(screen.getByRole('region', { name: 'Source' }));
  expect(source.getAllByRole('checkbox')).toHaveLength(5);
  fireEvent.keyDown(source.getByRole('combobox'), { key: 'ArrowDown' });
  fireEvent.click(await screen.findByRole('option', { name: /20/ }));
  expect(source.getAllByRole('checkbox')).toHaveLength(20);
  view.rerender(
    <Transfer
      dataSource={records}
      pagination={{ pageSize: 8, simple: false, showSizeChanger: true }}
    />,
  );
  expect(source.getAllByRole('checkbox')).toHaveLength(8);
});

test('Transfer keeps its bounded page after records shrink and grow', () => {
  const data = Array.from({ length: 12 }, (_, i) => ({
    key: String(i),
    title: `Item ${i + 1}`,
  }));
  const onChange = rs.fn();
  const pagination = { pageSize: 5, simple: false };
  const view = render(
    <Transfer dataSource={data} pagination={pagination} onChange={onChange} />,
  );
  const source = within(screen.getByRole('region', { name: 'Source' }));
  fireEvent.click(source.getByRole('button', { name: 'Page 3' }));
  expect(source.getByRole('checkbox', { name: 'Item 11' })).toBeInTheDocument();
  view.rerender(
    <Transfer
      dataSource={data.slice(0, 3)}
      pagination={pagination}
      onChange={onChange}
    />,
  );
  expect(source.getByRole('checkbox', { name: 'Item 1' })).toBeInTheDocument();
  view.rerender(
    <Transfer dataSource={data} pagination={pagination} onChange={onChange} />,
  );
  expect(source.getByRole('checkbox', { name: 'Item 1' })).toBeInTheDocument();
  expect(source.getByRole('button', { name: 'Page 1' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  expect(onChange).not.toHaveBeenCalled();
});

test('Transfer rejects invalid section sizes before calculating the page slice', () => {
  expect(() =>
    render(<Transfer dataSource={[]} pagination={{ pageSize: 0 }} />),
  ).toThrow('Pagination pageSize must be a positive integer');
});
