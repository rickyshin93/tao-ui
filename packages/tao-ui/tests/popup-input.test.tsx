import { expect, rs, test } from '@rstest/core';
import { fireEvent, render, screen } from '@testing-library/react';
import { AutoComplete } from '../src/components/auto-complete/auto-complete';
import { Cascader } from '../src/components/cascader/cascader';
import { Mentions } from '../src/components/mentions/mentions';
import { Select } from '../src/components/select/select';
import { TreeSelect } from '../src/components/tree-select/tree-select';

const options = [
  { value: 'alice', label: 'Alice', title: 'Alice' },
  { value: 'bob', label: 'Bob', title: 'Bob' },
];

function interruptComposition(input: HTMLElement) {
  fireEvent.focus(input);
  fireEvent.compositionStart(input);
  fireEvent.blur(input);
  fireEvent.focus(input);
}

test.each(['auto', 'tree', 'cascader'])(
  '%s resumes search after an interrupted composition',
  (kind) => {
    const onSearch = rs.fn();
    render(
      kind === 'auto' ? (
        <AutoComplete options={options} onSearch={onSearch} />
      ) : kind === 'tree' ? (
        <TreeSelect treeData={options} showSearch onSearch={onSearch} />
      ) : (
        <Cascader options={options} showSearch onSearch={onSearch} />
      ),
    );
    const input = screen.getByRole('combobox');
    interruptComposition(input);
    fireEvent.change(input, { target: { value: 'a' } });
    expect(onSearch).toHaveBeenCalledExactlyOnceWith('a');
  },
);

test('Mentions accepts Enter again after an interrupted composition', () => {
  render(<Mentions options={options} />);
  const input = screen.getByRole('textbox');
  interruptComposition(input);
  fireEvent.change(input, { target: { value: '@a' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(input).toHaveValue('@alice ');
});

test('mobile Select can create a tag after an interrupted composition', () => {
  const onChange = rs.fn();
  render(
    <Select
      mobile
      defaultOpen
      mode="tags"
      showSearch
      options={options}
      onChange={onChange}
    />,
  );
  const input = screen.getByRole('textbox');
  interruptComposition(input);
  fireEvent.change(input, { target: { value: 'new' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(onChange.mock.calls[0]?.[0]).toEqual(['new']);
});

test.each(['auto', 'cascader'])(
  '%s reports scrolling on the actual options viewport',
  (kind) => {
    const positions: number[] = [];
    const onPopupScroll = (event: React.UIEvent<HTMLDivElement>) =>
      positions.push(event.currentTarget.scrollTop);
    render(
      kind === 'auto' ? (
        <AutoComplete open options={options} onPopupScroll={onPopupScroll} />
      ) : (
        <Cascader open options={options} onPopupScroll={onPopupScroll} />
      ),
    );
    const list = screen.getByRole(kind === 'auto' ? 'listbox' : 'menu');
    list.scrollTop = 90;
    fireEvent.scroll(list);
    expect(positions).toEqual([90]);
  },
);

test('TreeSelect shows the full tree when the search field is hidden', () => {
  const view = render(<TreeSelect open showSearch treeData={options} />);
  fireEvent.change(screen.getByRole('combobox'), {
    target: { value: 'alice' },
  });
  expect(screen.queryByText('Bob')).toBeNull();
  view.rerender(<TreeSelect open showSearch={false} treeData={options} />);
  expect(screen.getByText('Bob')).toBeVisible();
});

test('TreeSelect leaves horizontal arrows for editing a search query', () => {
  render(<TreeSelect open showSearch treeData={options} />);
  const input = screen.getByRole('combobox');
  fireEvent.change(input, { target: { value: 'ali' } });
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  expect(fireEvent.keyDown(input, { key: 'ArrowLeft' })).toBe(true);
  expect(fireEvent.keyDown(input, { key: 'ArrowRight' })).toBe(true);
});

test.each(['tree', 'cascader'])(
  '%s associates the combobox with its open popup',
  (kind) => {
    render(
      kind === 'tree' ? (
        <TreeSelect open treeData={options} />
      ) : (
        <Cascader open options={options} />
      ),
    );
    const input = screen.getByRole('combobox');
    const popup = document.getElementById(input.getAttribute('aria-controls')!);
    expect(popup).toContainElement(screen.getByText('Alice'));
    expect(input).toHaveAttribute('aria-owns', popup!.id);
  },
);

test('Cascader reports the expanded mobile drawer on its trigger', () => {
  const { container } = render(
    <Cascader mobile defaultOpen options={options} />,
  );
  const trigger = container.querySelector('[role="combobox"]')!;
  expect(screen.getByRole('dialog')).toBeVisible();
  expect(trigger).toHaveAttribute('aria-expanded', 'true');
  expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
  expect(document.querySelector('[data-tao-select-engine-popup]')).toBeNull();
});

test('Cascader exposes a locked leaf checkbox as disabled without blocking its siblings', () => {
  render(
    <Cascader
      multiple
      open
      options={[{ ...options[0], disableCheckbox: true }, options[1]]}
    />,
  );
  expect(
    screen.getByRole('menuitemcheckbox', { name: 'Alice' }),
  ).toHaveAttribute('aria-disabled', 'true');
  expect(
    screen.getByRole('menuitemcheckbox', { name: 'Bob' }),
  ).not.toHaveAttribute('aria-disabled');
});
