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

test('disabling the whole tree blocks expansion from the switcher and the node title', () => {
  const onExpand = rstest.fn();
  const view = (expandAction: 'click' | 'doubleClick') => (
    <Tree
      disabled
      treeData={nodes}
      onExpand={onExpand}
      expandAction={expandAction}
    />
  );
  const { container, rerender } = render(view('click'));
  fireEvent.click(container.querySelector('[data-tao-tree-switcher-slot]')!);
  fireEvent.click(screen.getByText('Project'));
  rerender(view('doubleClick'));
  fireEvent.doubleClick(screen.getByText('Project'));
  expect(onExpand).not.toHaveBeenCalled();
  expect(screen.queryByText('Draft')).toBeNull();
});

test('autoExpandParent follows async data even when controlled keys stay identical', () => {
  const expandedKeys = ['draft'];
  const view = (data: DataNode[]) => (
    <Tree treeData={data} expandedKeys={expandedKeys} autoExpandParent />
  );
  const { rerender } = render(view([]));
  rerender(view(nodes));
  expect(screen.getByText('Draft')).toBeTruthy();
});

test('a nested title input owns its arrow keys and a prevented Enter', () => {
  const onSelect = rstest.fn();
  render(
    <Tree
      treeData={flat}
      onSelect={onSelect}
      activeKey="a"
      titleRender={(node) => (
        <input
          aria-label={String(node.key)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.preventDefault();
          }}
        />
      )}
    />,
  );
  const input = screen.getByRole('textbox', { name: 'a' });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onSelect).not.toHaveBeenCalled();
  expect(fireEvent.keyDown(input, { key: 'ArrowDown' })).toBe(true);
});

test('buttons inside a tree title do not expand or select the surrounding node', () => {
  const onExpand = rstest.fn();
  const onSelect = rstest.fn();
  const edit = rstest.fn();
  render(
    <Tree
      treeData={nodes}
      onExpand={onExpand}
      onSelect={onSelect}
      expandAction="click"
      titleRender={(node) => (
        <span>
          {String(node.title)}
          <button type="button" onClick={edit}>
            Edit
          </button>
        </span>
      )}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  expect(edit).toHaveBeenCalledTimes(1);
  expect(onExpand).not.toHaveBeenCalled();
  expect(onSelect).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Project'));
  expect(onExpand).toHaveBeenCalledTimes(1);
  expect(onSelect).toHaveBeenCalledTimes(1);
});

test('a virtual tree only references an active descendant while its row is mounted', () => {
  const data = Array.from({ length: 100 }, (_, i) => ({
    key: i,
    title: `Row ${i}`,
  }));
  render(<Tree treeData={data} activeKey={0} height={84} />);
  const tree = screen.getByRole('tree');
  const active = tree.getAttribute('aria-activedescendant')!;
  expect(document.getElementById(active)).toBeTruthy();
  fireEvent.scroll(tree, { target: { scrollTop: 1800 } });
  expect(document.getElementById(active)).toBeNull();
  expect(tree).not.toHaveAttribute('aria-activedescendant');
  fireEvent.scroll(tree, { target: { scrollTop: 0 } });
  expect(tree).toHaveAttribute('aria-activedescendant', active);
});

test('controlled checkedKeys updates recompute conducted parent check state', () => {
  const data = [
    {
      key: 'p',
      title: 'Parent',
      children: [
        { key: 'c1', title: 'Child 1' },
        { key: 'c2', title: 'Child 2' },
      ],
    },
  ];
  const { rerender } = render(
    <Tree
      treeData={data}
      checkable
      defaultExpandAll
      checkedKeys={['c1']}
    />,
  );
  const parentCheckbox = screen.getByRole('checkbox', { name: 'Parent' });
  expect(parentCheckbox).toHaveAttribute('aria-checked', 'mixed');
  rerender(
    <Tree
      treeData={data}
      checkable
      defaultExpandAll
      checkedKeys={['c1', 'c2']}
    />,
  );
  expect(parentCheckbox).toHaveAttribute('aria-checked', 'true');
});
