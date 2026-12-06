import { expect, rstest, test } from '@rstest/core';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { type DataNode, Tree } from '../../src/components/tree/tree';

const nodes: DataNode[] = [
  {
    key: 'project',
    title: 'Project',
    children: [
      { key: 'draft', title: 'Draft', isLeaf: true },
      { key: 'published', title: 'Published', isLeaf: true },
    ],
  },
];
const flat: DataNode[] = [
  { key: 'a', title: 'Alpha', isLeaf: true },
  { key: 'b', title: 'Beta', isLeaf: true },
  { key: 'c', title: 'Gamma', isLeaf: true },
];

test('keyboard focus starts on the visible selected node; Home and End jump', () => {
  const onSelect = rstest.fn();
  render(
    <Tree treeData={flat} defaultSelectedKeys={['b']} onSelect={onSelect} />,
  );
  const tree = screen.getByRole('tree');
  fireEvent.focus(tree);
  fireEvent.keyDown(tree, { key: 'ArrowDown' });
  fireEvent.keyDown(tree, { key: 'Enter' });
  expect(onSelect.mock.calls[0][0]).toEqual(['c']);
  fireEvent.keyDown(tree, { key: 'Home' });
  fireEvent.keyDown(tree, { key: ' ' });
  expect(onSelect.mock.calls[1][0]).toEqual(['a']);
  fireEvent.keyDown(tree, { key: 'End' });
  fireEvent.keyDown(tree, { key: 'ArrowDown' });
  fireEvent.keyDown(tree, { key: ' ' });
  expect(onSelect.mock.calls[2][0]).toEqual([]);
});

test('Enter expands a parent, ArrowLeft returns to the parent and Space checks', () => {
  const onCheck = rstest.fn();
  render(<Tree treeData={nodes} checkable onCheck={onCheck} />);
  const tree = screen.getByRole('tree');
  fireEvent.focus(tree);
  fireEvent.keyDown(tree, { key: 'Enter' });
  expect(screen.getByText('Draft')).toBeVisible();
  fireEvent.keyDown(tree, { key: 'ArrowDown' });
  fireEvent.keyDown(tree, { key: ' ' });
  expect(onCheck.mock.calls[0][0]).toEqual(['draft']);
  fireEvent.keyDown(tree, { key: 'ArrowLeft' });
  fireEvent.keyDown(tree, { key: 'ArrowLeft' });
  expect(screen.queryByText('Draft')).toBeNull();
});

test('multiple selection toggles keys and single selection can deselect', () => {
  const onSelect = rstest.fn();
  const { rerender } = render(
    <Tree treeData={flat} multiple onSelect={onSelect} />,
  );
  fireEvent.click(screen.getByText('Alpha'));
  fireEvent.click(screen.getByText('Beta'));
  expect(onSelect.mock.calls[1][0]).toEqual(['a', 'b']);
  fireEvent.click(screen.getByText('Alpha'));
  expect(onSelect.mock.calls[2][0]).toEqual(['b']);
  expect(onSelect.mock.calls[2][1]).toMatchObject({
    selected: false,
    node: { key: 'a' },
  });
  rerender(<Tree treeData={flat} onSelect={onSelect} />);
  fireEvent.click(screen.getByText('Gamma'));
  fireEvent.click(screen.getByText('Gamma'));
  expect(onSelect.mock.calls.at(-1)?.[0]).toEqual([]);
});

test('titleRender, icon render props and expandAction click', () => {
  render(
    <Tree
      treeData={nodes}
      showIcon
      icon={(node) => <span>{node.expanded ? 'open' : 'closed'}</span>}
      titleRender={(node) => <b>{`${String(node.title)}!`}</b>}
      expandAction="click"
    />,
  );
  expect(screen.getByText('closed')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Project!'));
  expect(screen.getByText('Draft!')).toBeVisible();
  expect(screen.getByText('open')).toBeInTheDocument();
});

test('controlled checked keys are conducted and defaultExpandAll opens parents', () => {
  render(
    <Tree
      treeData={nodes}
      checkable
      defaultExpandAll
      checkedKeys={['project']}
    />,
  );
  expect(screen.getByRole('checkbox', { name: 'Draft' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
});

test('checkable nodes that are not selectable toggle their checkbox from the title', () => {
  const onCheck = rstest.fn();
  render(
    <Tree treeData={flat} checkable selectable={false} onCheck={onCheck} />,
  );
  fireEvent.click(screen.getByText('Beta'));
  expect(onCheck.mock.calls[0][0]).toEqual(['b']);
});

test('right click, double click and node click callbacks receive the node', () => {
  const onRightClick = rstest.fn();
  const onDoubleClick = rstest.fn();
  const onClick = rstest.fn();
  render(
    <Tree
      treeData={flat}
      onRightClick={onRightClick}
      onDoubleClick={onDoubleClick}
      onClick={onClick}
    />,
  );
  fireEvent.contextMenu(screen.getByText('Alpha'));
  fireEvent.doubleClick(screen.getByText('Beta'));
  fireEvent.click(screen.getByText('Gamma'));
  expect(onRightClick.mock.calls[0][0].node.key).toBe('a');
  expect(onDoubleClick.mock.calls[0][1].key).toBe('b');
  expect(onClick.mock.calls[0][1].key).toBe('c');
});

test('a disabled parent keeps its children interactive', () => {
  const onSelect = rstest.fn();
  render(
    <Tree
      treeData={[
        {
          key: 'p',
          title: 'Parent',
          disabled: true,
          children: [{ key: 'kid', title: 'Kid' }],
        },
      ]}
      defaultExpandAll
      onSelect={onSelect}
    />,
  );
  fireEvent.click(screen.getByText('Parent'));
  fireEvent.click(screen.getByText('Kid'));
  expect(onSelect).toHaveBeenCalledTimes(1);
  expect(onSelect.mock.calls[0][0]).toEqual(['kid']);
});

test('a failed load collapses the node again', async () => {
  const { container } = render(
    <Tree
      treeData={[{ key: 'remote', title: 'Remote' }]}
      loadData={() => Promise.reject(new Error('nope'))}
    />,
  );
  await act(async () =>
    fireEvent.click(container.querySelector('[data-tao-tree-switcher]')!),
  );
  await waitFor(() =>
    expect(screen.getByRole('treeitem')).toHaveAttribute(
      'aria-expanded',
      'false',
    ),
  );
});

test('virtual list caps height instead of fixing it, so short trees shrink', () => {
  const { container } = render(<Tree treeData={nodes} height={256} />);
  const list = container.querySelector<HTMLElement>('[data-tao-tree-list]');
  expect(list?.dataset.taoVirtual).toBe('true');
  expect(list?.style.maxHeight).toBe('256px');
  expect(list?.style.height).toBe('');
});
