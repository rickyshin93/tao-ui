import { expect, rstest, test } from '@rstest/core';
import { fireEvent, render, screen } from '@testing-library/react';
import { TreeSelect } from '../../src/components/tree-select/tree-select';

const treeData = [
  {
    value: 'team',
    title: 'Team',
    children: [
      { value: 'alice', title: 'Alice' },
      { value: 'bob', title: 'Bob' },
    ],
  },
  { value: 'guest', title: 'Guest' },
];

test('SHOW_CHILD is the checkable default and displays leaves', async () => {
  const onChange = rstest.fn();
  render(
    <TreeSelect
      treeData={treeData}
      treeCheckable
      defaultValue={['team']}
      onChange={onChange}
    />,
  );
  expect(screen.getByText('Alice')).toBeInTheDocument();
  expect(screen.getByText('Bob')).toBeInTheDocument();
  expect(screen.queryByText('Team')).toBeNull();
});

test('SHOW_ALL displays every checked node', () => {
  render(
    <TreeSelect
      treeData={treeData}
      treeCheckable
      showCheckedStrategy={TreeSelect.SHOW_ALL}
      defaultValue={['team']}
    />,
  );
  expect(screen.getByText('Team')).toBeInTheDocument();
  expect(screen.getByText('Alice')).toBeInTheDocument();
});

test('Backspace on an empty search removes the last tag', () => {
  const onChange = rstest.fn();
  const onDeselect = rstest.fn();
  render(
    <TreeSelect
      treeData={treeData}
      multiple
      defaultValue={['alice', 'guest']}
      onChange={onChange}
      onDeselect={onDeselect}
    />,
  );
  fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Backspace' });
  expect(onChange.mock.calls[0][0]).toEqual(['alice']);
  expect(onDeselect.mock.calls[0][0]).toBe('guest');
});

test('conducted removal unchecks the parent and emits the formatted leaves', () => {
  const onChange = rstest.fn();
  render(
    <TreeSelect
      treeData={treeData}
      treeCheckable
      defaultValue={['team']}
      onChange={onChange}
    />,
  );
  fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Backspace' });
  expect(onChange.mock.calls[0][0]).toEqual(['alice']);
});

test('maxTagCount collapses the overflow into a rest tag', () => {
  render(
    <TreeSelect
      treeData={treeData}
      multiple
      maxTagCount={1}
      maxTagPlaceholder={(omitted) => `+${omitted.length} more`}
      defaultValue={['alice', 'bob', 'guest']}
    />,
  );
  expect(screen.getByText('Alice')).toBeInTheDocument();
  expect(screen.queryByText('Bob')).toBeNull();
  expect(screen.getByText('+2 more')).toBeInTheDocument();
});

test('labelInValue single selection returns a labeled value', async () => {
  const onChange = rstest.fn();
  render(
    <TreeSelect
      treeData={treeData}
      labelInValue
      defaultOpen
      treeDefaultExpandAll
      onChange={onChange}
    />,
  );
  fireEvent.click(await screen.findByText('Guest'));
  expect(onChange.mock.calls[0][0]).toEqual({ value: 'guest', label: 'Guest' });
  expect(onChange.mock.calls[0][1]).toBeNull();
});

test('single clear emits undefined', () => {
  const onChange = rstest.fn();
  const { container } = render(
    <TreeSelect
      treeData={treeData}
      allowClear
      defaultValue="guest"
      onChange={onChange}
    />,
  );
  const clear = container.querySelector(
    '[data-tao-select-engine-clear], .tao-select-engine-clear',
  );
  fireEvent.mouseDown(clear!);
  fireEvent.click(clear!);
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange.mock.calls[0][0]).toBeUndefined();
});

test('search keeps a matching parent subtree', async () => {
  const onSearch = rstest.fn();
  render(
    <TreeSelect
      treeData={treeData}
      showSearch
      treeNodeFilterProp="title"
      onSearch={onSearch}
    />,
  );
  const input = screen.getByRole('combobox');
  fireEvent.focus(input);
  fireEvent.mouseDown(input);
  fireEvent.change(input, { target: { value: 'tea' } });
  expect(onSearch).toHaveBeenLastCalledWith('tea');
  expect(await screen.findByText('Alice')).toBeInTheDocument();
  expect(screen.queryByText('Guest')).toBeNull();
});

test('onChange extra reports the trigger value and checked state', async () => {
  const onChange = rstest.fn();
  render(
    <TreeSelect
      treeData={treeData}
      treeCheckable
      defaultOpen
      treeDefaultExpandAll
      onChange={onChange}
    />,
  );
  fireEvent.click(await screen.findByText('Bob'));
  expect(onChange.mock.calls[0][0]).toEqual(['bob']);
  expect(onChange.mock.calls[0][1]).toEqual(['Bob']);
  expect(onChange.mock.calls[0][2]).toMatchObject({
    triggerValue: 'bob',
    checked: true,
  });
});
