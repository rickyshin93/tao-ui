import { expect, rs, test } from '@rstest/core';
import { fireEvent, render, screen } from '@testing-library/react';
import { type DirectoryTreeProps, Tree } from '../../src/components/tree/tree';

const data = [
  { key: 'a', title: 'Alpha', isLeaf: true },
  { key: 'b', title: 'Beta', isLeaf: true },
  { key: 'c', title: 'Gamma', isLeaf: true },
];

test('DirectoryTree selection callbacks cannot alter selection or its shift range', () => {
  const onSelect = rs.fn<NonNullable<DirectoryTreeProps['onSelect']>>();
  onSelect.mockImplementationOnce((keys) => {
    keys.length = 0;
  });
  render(<Tree.DirectoryTree treeData={data} multiple onSelect={onSelect} />);

  fireEvent.click(screen.getByText('Alpha'));
  expect(
    screen.getByText('Alpha').closest('[role="treeitem"]'),
  ).toHaveAttribute('aria-selected', 'true');
  fireEvent.click(screen.getByText('Gamma'), { shiftKey: true });
  expect(onSelect).toHaveBeenLastCalledWith(
    ['a', 'b', 'c'],
    expect.objectContaining({ selected: true }),
  );
});

test('DirectoryTree expansion callbacks cannot clear expanded children', () => {
  render(
    <Tree.DirectoryTree
      treeData={[{ key: 'folder', title: 'Folder', children: data }]}
      onExpand={(keys) => {
        keys.length = 0;
      }}
    />,
  );
  fireEvent.click(screen.getByText('Folder'));
  expect(screen.getByText('Alpha')).toBeVisible();
});

test.each(['ctrlKey', 'metaKey'] as const)(
  'DirectoryTree reports deselection with %s',
  (modifier) => {
    const onSelect = rs.fn();
    render(<Tree.DirectoryTree treeData={data} multiple onSelect={onSelect} />);
    fireEvent.click(screen.getByText('Alpha'));
    fireEvent.click(screen.getByText('Alpha'), { [modifier]: true });
    expect(onSelect).toHaveBeenLastCalledWith(
      [],
      expect.objectContaining({ selected: false, selectedNodes: [] }),
    );
  },
);

test('DirectoryTree first Shift click selects a node and establishes a range anchor', () => {
  const onSelect = rs.fn();
  render(<Tree.DirectoryTree treeData={data} multiple onSelect={onSelect} />);
  fireEvent.click(screen.getByText('Beta'), { shiftKey: true });
  expect(onSelect).toHaveBeenLastCalledWith(
    ['b'],
    expect.objectContaining({ selected: true, selectedNodes: [data[1]] }),
  );
  fireEvent.click(screen.getByText('Gamma'), { shiftKey: true });
  expect(onSelect).toHaveBeenLastCalledWith(
    ['b', 'c'],
    expect.objectContaining({
      selected: true,
      selectedNodes: [data[1], data[2]],
    }),
  );
});

test('DirectoryTree modifier selection does not report a deleted node', () => {
  const onSelect = rs.fn();
  const view = render(
    <Tree.DirectoryTree treeData={data} multiple onSelect={onSelect} />,
  );
  fireEvent.click(screen.getByText('Alpha'));
  view.rerender(
    <Tree.DirectoryTree
      treeData={data.slice(1)}
      multiple
      onSelect={onSelect}
    />,
  );
  fireEvent.click(screen.getByText('Beta'), { ctrlKey: true });
  expect(onSelect).toHaveBeenLastCalledWith(
    ['b'],
    expect.objectContaining({ selectedNodes: [data[1]] }),
  );
});

test('DirectoryTree keeps node order and reflects replacement controlled selections', () => {
  const nodes = [
    { key: 1, title: 'First' },
    { key: 'two', title: 'Second' },
    { key: 3, title: 'Third' },
  ];
  const onSelect = rs.fn();
  const renderTree = (selectedKeys: Array<string | number>) => (
    <Tree.DirectoryTree
      treeData={nodes}
      selectedKeys={selectedKeys}
      multiple
      onSelect={onSelect}
    />
  );
  const view = render(renderTree([3]));
  fireEvent.click(screen.getByText('First'), { ctrlKey: true });
  expect(onSelect).toHaveBeenLastCalledWith(
    [3, 1],
    expect.objectContaining({ selectedNodes: [nodes[0], nodes[2]] }),
  );

  view.rerender(renderTree(['1']));
  expect(screen.getByRole('treeitem', { name: 'First' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(screen.getByRole('treeitem', { name: 'Third' })).toHaveAttribute(
    'aria-selected',
    'false',
  );
});

test('DirectoryTree Shift click recovers after its anchor is removed', () => {
  const onSelect = rs.fn();
  const view = render(
    <Tree.DirectoryTree treeData={data} multiple onSelect={onSelect} />,
  );
  fireEvent.click(screen.getByText('Alpha'));
  view.rerender(
    <Tree.DirectoryTree
      treeData={data.slice(1)}
      multiple
      onSelect={onSelect}
    />,
  );
  fireEvent.click(screen.getByText('Beta'), { shiftKey: true });
  expect(onSelect).toHaveBeenLastCalledWith(
    ['b'],
    expect.objectContaining({ selected: true, selectedNodes: [data[1]] }),
  );
});

test.each(['Enter', ' '])(
  'DirectoryTree multiple selection supports the %j key',
  (key) => {
    const onSelect = rs.fn();
    render(<Tree.DirectoryTree treeData={data} multiple onSelect={onSelect} />);
    const tree = screen.getByRole('tree');
    fireEvent.focus(tree);
    fireEvent.keyDown(tree, { key });
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(
      ['a'],
      expect.objectContaining({ selected: true }),
    );
  },
);

test('DirectoryTree Shift selection cannot reintroduce a removed node', () => {
  const removed = { key: 'removed', title: 'Removed', isLeaf: true };
  const onSelect = rs.fn();
  const view = render(
    <Tree.DirectoryTree
      treeData={[removed, ...data]}
      multiple
      onSelect={onSelect}
    />,
  );
  fireEvent.click(screen.getByText('Removed'));
  fireEvent.click(screen.getByText('Alpha'), { metaKey: true });
  view.rerender(
    <Tree.DirectoryTree treeData={data} multiple onSelect={onSelect} />,
  );
  fireEvent.click(screen.getByText('Gamma'), { shiftKey: true });
  expect(onSelect).toHaveBeenLastCalledWith(
    ['a', 'b', 'c'],
    expect.objectContaining({ selectedNodes: data }),
  );
});

test('DirectoryTree Shift selection respects replacement controlled keys', () => {
  const extra = [
    { key: 'd', title: 'Delta', isLeaf: true },
    { key: 'e', title: 'Echo', isLeaf: true },
  ];
  const onSelect = rs.fn();
  const renderTree = (selectedKeys: string[]) => (
    <Tree.DirectoryTree
      treeData={[...data, ...extra]}
      selectedKeys={selectedKeys}
      multiple
      onSelect={onSelect}
    />
  );
  const view = render(renderTree(['d']));
  fireEvent.click(screen.getByText('Alpha'), { metaKey: true });
  view.rerender(renderTree(['a', 'e']));
  fireEvent.click(screen.getByText('Gamma'), { shiftKey: true });
  expect(onSelect.mock.calls.at(-1)?.[0]).toEqual(['a', 'e', 'b', 'c']);
});

test.each([undefined, true])(
  'DirectoryTree Shift ranges include visible descendants (autoExpandParent=%s)',
  (autoExpandParent) => {
    const onSelect = rs.fn();
    render(
      <Tree.DirectoryTree
        multiple
        treeData={[
          data[0],
          { key: 'folder', title: 'Folder', children: [data[1]] },
          data[2],
        ]}
        expandedKeys={['b']}
        autoExpandParent={autoExpandParent}
        onSelect={onSelect}
      />,
    );
    fireEvent.click(screen.getByText('Alpha'));
    fireEvent.click(screen.getByText('Beta'), { shiftKey: true });
    expect(onSelect).toHaveBeenLastCalledWith(
      ['a', 'folder', 'b'],
      expect.objectContaining({ selected: true }),
    );
  },
);
