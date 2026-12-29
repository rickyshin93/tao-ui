import { expect, rs, test } from '@rstest/core';
import { fireEvent, render, screen } from '@testing-library/react';
import { TreeSelect } from '../../src/components/tree-select/tree-select';
import { TaoProvider } from '../../src/provider/tao-provider';

const alpha = { value: 'a', title: 'Alpha' };
const beta = { value: 'b', title: 'Beta' };

test.each([false, true])(
  'clearing TreeSelect preserves locked nodes (checkable=%s)',
  (checkable) => {
    const onChange = rs.fn();
    render(
      <TreeSelect
        multiple
        treeCheckable={checkable}
        allowClear
        treeData={[
          { ...alpha, disabled: !checkable, disableCheckbox: checkable },
          beta,
        ]}
        defaultValue={['a', 'b']}
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange.mock.calls[0]?.[0]).toEqual(['a']);
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
  },
);

test('clear can discard just the search text when every selected tag is locked', () => {
  const onChange = rs.fn();
  render(
    <TreeSelect
      multiple
      showSearch
      allowClear
      treeData={[{ ...alpha, disabled: true }, beta]}
      defaultValue={['a']}
      onChange={onChange}
    />,
  );
  const input = screen.getByRole('combobox');
  fireEvent.change(input, { target: { value: 'be' } });
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(input).toHaveValue('');
  expect(onChange).not.toHaveBeenCalled();
  expect(
    screen.getByText('Alpha', {
      selector: '[data-tao-select-engine-item-content]',
    }),
  ).toBeInTheDocument();
});

test('strict mode keeps half-checked items through successive changes', () => {
  const change = rs.fn();
  render(
    <TreeSelect
      treeCheckStrictly
      defaultOpen
      treeData={[alpha, beta, { value: 'c', title: 'Gamma' }]}
      defaultValue={[{ value: 'c', label: 'Gamma', halfChecked: true }]}
      onChange={change}
    />,
  );
  fireEvent.click(screen.getByText('Alpha'));
  fireEvent.click(screen.getByText('Beta'));
  expect(change.mock.calls[1]?.[0]).toContainEqual({
    value: 'c',
    label: 'Gamma',
    halfChecked: true,
  });
});

test('strict mode shows labels for values not yet loaded', () => {
  render(
    <TreeSelect
      treeCheckStrictly
      defaultValue={[{ value: 'a', label: 'Alpha' }]}
      treeData={[]}
    />,
  );
  expect(screen.getByText('Alpha')).toBeVisible();
});

test('an unrelated choice keeps the label supplied for a selected item', () => {
  const change = rs.fn();
  render(
    <TreeSelect
      multiple
      labelInValue
      defaultOpen
      treeData={[alpha, beta]}
      defaultValue={[{ value: 'a', label: 'Alias' }]}
      onChange={change}
    />,
  );
  expect(screen.getByText('Alias')).toBeVisible();
  fireEvent.click(screen.getByText('Beta'));
  expect(change.mock.calls[0]?.[0]).toContainEqual({
    value: 'a',
    label: 'Alias',
  });
  expect(screen.getByText('Alias')).toBeVisible();
});

test.each([{ disableCheckbox: true }, { checkable: false }])(
  'Backspace skips an item with a disabled check action (%j)',
  (flags) => {
    const change = rs.fn();
    render(
      <TreeSelect
        treeCheckable
        treeData={[alpha, { ...beta, ...flags }]}
        defaultValue={['a', 'b']}
        onChange={change}
      />,
    );
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Backspace' });
    expect(change.mock.calls[0]?.[0]).toEqual(['b']);
  },
);

test('a custom tag cannot remove a value while the whole picker is disabled', () => {
  const change = rs.fn();
  render(
    <TreeSelect
      disabled
      multiple
      treeData={[alpha]}
      defaultValue={['a']}
      onChange={change}
      tagRender={({ onClose }) => (
        <button type="button" onClick={onClose}>
          Close
        </button>
      )}
    />,
  );
  fireEvent.click(screen.getByText('Close'));
  expect(change).not.toHaveBeenCalled();
});

test('Enter can select an asynchronously loaded match in an open popup', () => {
  const change = rs.fn();
  const picker = (treeData: (typeof alpha)[]) => (
    <TreeSelect open showSearch treeData={treeData} onChange={change} />
  );
  const view = render(picker([]));
  const input = screen.getByRole('combobox');
  fireEvent.change(input, { target: { value: 'b' } });
  view.rerender(picker([alpha, beta]));
  expect(screen.getByText('Beta')).toBeVisible();
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(change.mock.calls[0]?.[0]).toBe('b');
});

test('removing an active row clears its reference until the user navigates again', () => {
  const change = rs.fn();
  const view = render(<TreeSelect open treeData={[alpha]} onChange={change} />);
  view.rerender(<TreeSelect open treeData={[beta]} onChange={change} />);
  const input = screen.getByRole('combobox');
  expect(input).not.toHaveAttribute('aria-activedescendant');
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(change).not.toHaveBeenCalled();
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  const id = input.getAttribute('aria-activedescendant');
  expect(document.getElementById(id!)).toHaveTextContent('Beta');
});

test('strict mode prefers the label supplied with the selection', () => {
  render(
    <TreeSelect
      treeCheckStrictly
      defaultValue={[{ value: 'a', label: 'Alias' }]}
      treeData={[alpha]}
    />,
  );
  expect(screen.getByText('Alias')).toBeVisible();
});

test('a functional title renders in the selection as it does in the tree', () => {
  render(
    <TreeSelect
      treeData={[{ value: 'a', title: () => 'Alpha' }]}
      defaultValue="a"
    />,
  );
  expect(screen.getByText('Alpha')).toBeVisible();
});

test('Enter can select server-filtered options without matching their IDs', () => {
  const change = rs.fn();
  render(
    <TreeSelect
      open
      showSearch
      filterTreeNode={false}
      treeData={[alpha]}
      onChange={change}
    />,
  );
  const input = screen.getByRole('combobox');
  fireEvent.change(input, { target: { value: 'Alpha' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(change.mock.calls[0]?.[0]).toBe('a');
});

test('a rerender with equivalent options retains keyboard navigation', () => {
  const change = rs.fn();
  const picker = () => (
    <TreeSelect open treeData={[alpha, beta]} onChange={change} />
  );
  const view = render(picker());
  const input = screen.getByRole('combobox');
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  view.rerender(picker());
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(change.mock.calls[0]?.[0]).toBe('b');
});

test('mutating the previous selection in a change handler cannot rewrite a controlled value', () => {
  const value = [{ value: 'a', label: 'Alpha' }];
  render(
    <TreeSelect
      multiple
      labelInValue
      value={value}
      treeData={[alpha, beta]}
      defaultOpen
      onChange={(_, __, extra) => {
        extra.preValue[0].value = 'other';
      }}
    />,
  );
  fireEvent.click(screen.getByText('Beta'));
  expect(value[0].value).toBe('a');
});

test('a local disabled override enables both the TreeSelect input and its tree', () => {
  const change = rs.fn();
  render(
    <TaoProvider disabled>
      <TreeSelect
        disabled={false}
        defaultOpen
        treeData={[alpha]}
        onChange={change}
      />
    </TaoProvider>,
  );
  expect(screen.getByRole('combobox')).toBeEnabled();
  fireEvent.click(screen.getByText('Alpha'));
  expect(change.mock.calls[0]?.[0]).toBe('a');
});

test('closed TreeSelect rerenders reuse memoized checked display values', () => {
  const treeData = [
    {
      value: 'p',
      title: 'Parent',
      children: [
        { value: 'c1', title: 'Child 1' },
        { value: 'c2', title: 'Child 2' },
      ],
    },
  ];
  const value = ['c1', 'c2'];
  const treeTitleRender = rs.fn((node: { title?: string }) => node.title);
  const { rerender } = render(
    <TreeSelect
      treeData={treeData}
      treeCheckable
      multiple
      value={value}
      treeTitleRender={treeTitleRender}
      placeholder="p1"
    />,
  );
  expect(treeTitleRender).toHaveBeenCalledTimes(2);
  rerender(
    <TreeSelect
      treeData={treeData}
      treeCheckable
      multiple
      value={value}
      treeTitleRender={treeTitleRender}
      placeholder="p2"
    />,
  );
  expect(treeTitleRender).toHaveBeenCalledTimes(2);
});
