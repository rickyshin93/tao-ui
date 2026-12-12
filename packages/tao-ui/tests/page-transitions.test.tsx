import { expect, rs, test } from '@rstest/core';
import { fireEvent, render, screen } from '@testing-library/react';
import { List } from '../src/components/list/list';
import { Table } from '../src/components/table/table';

const rows = Array.from({ length: 12 }, (_, i) => ({
  key: i + 1,
  name: `Row ${i + 1}`,
}));
const item = (row: (typeof rows)[number]) => <List.Item>{row.name}</List.Item>;
const columns = [{ title: 'Name', dataIndex: 'name' as const }];

test.each(['Table', 'List'])(
  '%s never renders rows past the declared total',
  (kind) => {
    const renderPage = (total: number) => {
      const pagination = { current: 2, pageSize: 5, total };
      return kind === 'Table' ? (
        <Table
          rowKey="key"
          columns={columns}
          dataSource={rows}
          pagination={pagination}
        />
      ) : (
        <List dataSource={rows} renderItem={item} pagination={pagination} />
      );
    };
    const view = render(renderPage(7));
    expect(screen.getByText('Row 7')).toBeInTheDocument();
    expect(screen.queryByText('Row 8')).toBeNull();
    view.rerender(renderPage(0));
    expect(screen.queryAllByText(/^Row /)).toHaveLength(0);
  },
);

test('negative controlled table pages never read rows from the end of the array', () => {
  render(
    <Table
      rowKey="key"
      columns={columns}
      dataSource={rows}
      pagination={{ current: -1, pageSize: 2 }}
    />,
  );
  expect(screen.queryAllByText(/^Row /)).toHaveLength(0);
});

test('unmounting table selection removes row highlights', () => {
  const view = render(
    <Table
      rowKey="key"
      columns={columns}
      dataSource={rows}
      rowSelection={{}}
    />,
  );
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select row 1' }));
  expect(screen.getByText('Row 1').closest('tr')).toHaveAttribute(
    'data-tao-selected',
  );
  view.rerender(<Table rowKey="key" columns={columns} dataSource={rows} />);
  expect(screen.getByText('Row 1').closest('tr')).not.toHaveAttribute(
    'data-tao-selected',
  );
});

test('switching from multiple selection to radio leaves at most one highlighted row', () => {
  const view = render(
    <Table
      rowKey="key"
      columns={columns}
      dataSource={rows}
      rowSelection={{}}
    />,
  );
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select row 1' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select row 2' }));
  view.rerender(
    <Table
      rowKey="key"
      columns={columns}
      dataSource={rows}
      rowSelection={{ type: 'radio' }}
    />,
  );
  const checked = screen
    .getAllByRole('radio')
    .filter((node) => (node as HTMLInputElement).checked);
  expect(
    document.querySelectorAll('[data-tao-table-row][data-tao-selected]'),
  ).toHaveLength(checked.length);
  expect(checked).toEqual([
    screen.getByRole('radio', { name: 'Select row 1' }),
  ]);
});

test.each(['page', 'simple', 'quick'] as const)(
  'List %s navigation to the current page does not request it again',
  (kind) => {
    const onChange = rs.fn();
    render(
      <List
        dataSource={rows}
        renderItem={item}
        pagination={{
          defaultCurrent: 2,
          pageSize: 3,
          onChange,
          simple: kind === 'simple',
          showQuickJumper: kind === 'quick',
        }}
      />,
    );
    if (kind === 'page')
      fireEvent.click(screen.getByRole('button', { name: 'Page 2' }));
    else {
      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: '02' } });
      fireEvent.keyDown(input, { key: 'Enter' });
      fireEvent.keyUp(input, { key: 'Enter' });
    }
    expect(onChange).not.toHaveBeenCalled();
  },
);

test.each([true, false])(
  'controlled navigation discards pending page text (simple=%s)',
  (simple) => {
    const onChange = rs.fn();
    const example = (current: number) => (
      <List
        dataSource={rows}
        renderItem={item}
        pagination={{
          current,
          pageSize: 2,
          showQuickJumper: !simple,
          simple,
          onChange,
        }}
      />
    );
    const view = render(example(1));
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: '5' } });
    view.rerender(example(2));
    expect(input).toHaveValue(simple ? '2' : '');
    fireEvent.blur(input);
    expect(onChange).not.toHaveBeenCalled();
  },
);

test('an active List page size outside the options still has a label', () => {
  render(
    <List
      dataSource={rows}
      renderItem={item}
      pagination={{
        pageSize: 3,
        showSizeChanger: true,
        pageSizeOptions: [5, 10],
      }}
    />,
  );
  expect(screen.getByRole('combobox')).toHaveTextContent('3 / page');
});

test('List respects the disabled flag of its size selector', () => {
  render(
    <List
      dataSource={rows}
      renderItem={item}
      pagination={{ showSizeChanger: { disabled: true, options: [] } }}
    />,
  );
  expect(screen.getByRole('combobox')).toHaveAttribute('data-disabled');
});

test('clicking a page button while editing the quick jumper sends only the button request', () => {
  const onChange = rs.fn();
  render(
    <List
      dataSource={rows}
      renderItem={item}
      pagination={{ pageSize: 2, showQuickJumper: true, onChange }}
    />,
  );
  const input = screen.getByRole('textbox');
  const next = screen.getByRole('button', { name: 'Next' });
  fireEvent.change(input, { target: { value: '4' } });
  fireEvent.blur(input, { relatedTarget: next });
  fireEvent.click(next);
  expect(onChange).toHaveBeenCalledExactlyOnceWith(2, 2);
});
