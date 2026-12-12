import { expect, test } from '@rstest/core';
import { fireEvent, render, screen } from '@testing-library/react';
import { List } from '../src/components/list/list';
import { Listy } from '../src/components/listy/listy';
import { Table } from '../src/components/table/table';
import { Transfer } from '../src/components/transfer/transfer';

const rows = [
  { key: 1, title: 'Number' },
  { key: '1', title: 'String' },
];
type Row = (typeof rows)[number];
function editor(row: Row) {
  return <input aria-label={row.title} />;
}

const views = {
  Table: (data: Row[]) => (
    <Table
      columns={[{ title: 'Draft', render: (_, row) => editor(row) }]}
      rowKey="key"
      dataSource={data}
      pagination={false}
    />
  ),
  List: (data: Row[]) => (
    <List dataSource={data} rowKey="key" renderItem={editor} />
  ),
  Listy: (data: Row[]) => (
    <Listy items={data} rowKey="key" itemRender={editor} />
  ),
  Transfer: (data: Row[]) => (
    <Transfer
      dataSource={data}
      oneWay
      targetKeys={data.map((row) => row.key)}
      render={editor}
    />
  ),
};

for (const [component, draw] of Object.entries(views)) {
  test(`${component} keeps numeric and text row keys distinct on reorder`, () => {
    const view = render(draw(rows));
    const input = screen.getByRole('textbox', { name: 'Number' });
    fireEvent.change(input, { target: { value: 'draft' } });
    view.rerender(draw([...rows].reverse()));
    expect(screen.getByRole('textbox', { name: 'Number' })).toHaveValue(
      'draft',
    );
    expect(screen.getByRole('textbox', { name: 'String' })).toHaveValue('');
  });
}

test('grouped Listy keeps drafts with numerically and textually keyed groups', () => {
  const draw = (items: Row[]) => (
    <Listy
      items={items}
      rowKey="title"
      group={{
        key: (row) => row.key,
        title: (_, group) => editor(group[0]),
      }}
      itemRender={(row) => row.title}
    />
  );
  const view = render(draw(rows));
  const input = screen.getByRole('textbox', { name: 'Number' });
  view.rerender(draw([...rows].reverse()));
  expect(screen.getByRole('textbox', { name: 'Number' })).toBe(input);
});
