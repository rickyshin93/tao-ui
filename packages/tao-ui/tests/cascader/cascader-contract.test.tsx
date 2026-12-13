import { expect, rstest, test } from '@rstest/core';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Cascader } from '../../src/components/cascader/cascader';

const options = [
  {
    value: 'cn',
    label: 'China',
    children: [
      { value: 'sh', label: 'Shanghai' },
      { value: 'hz', label: 'Hangzhou' },
    ],
  },
  {
    value: 'us',
    label: 'USA',
    children: [{ value: 'ny', label: 'New York', disableCheckbox: true }],
  },
];
const item = (name: string) =>
  screen.getByRole('menuitemcheckbox', { name: new RegExp(`^${name}`) });

test('hover expand opens the next column without selecting', async () => {
  const onChange = rstest.fn();
  render(
    <Cascader
      options={options}
      defaultOpen
      expandTrigger="hover"
      onChange={onChange}
    />,
  );
  await screen.findByText('China');
  fireEvent.mouseEnter(item('China'));
  expect(await screen.findByText('Shanghai')).toBeInTheDocument();
  expect(onChange).not.toHaveBeenCalled();
});

test('multiple defaults to SHOW_PARENT once every child is checked', async () => {
  const onChange = rstest.fn();
  render(
    <Cascader
      options={options}
      multiple
      defaultOpen
      defaultValue={[['cn', 'sh']]}
      onChange={onChange}
    />,
  );
  fireEvent.click(await screen.findByText('China'));
  fireEvent.click(screen.getByText('Hangzhou'));
  expect(onChange.mock.calls[0][0]).toEqual([['cn']]);
  expect(item('China')).toHaveAttribute('aria-checked', 'true');
});

test('half-checked parents are not reported as checked', async () => {
  render(
    <Cascader
      options={options}
      multiple
      defaultOpen
      defaultValue={[['cn', 'sh']]}
    />,
  );
  await screen.findAllByText('China');
  expect(item('China')).toHaveAttribute('aria-checked', 'false');
});

test('checkStrictly does not conduct to children', async () => {
  const onChange = rstest.fn();
  render(
    <Cascader
      options={options}
      multiple
      checkStrictly
      defaultOpen
      defaultValue={[['cn']]}
      onChange={onChange}
    />,
  );
  await screen.findAllByText('China');
  fireEvent.click(item('China'));
  expect(item('China')).toHaveAttribute('aria-checked', 'true');
  expect(item('Shanghai')).toHaveAttribute('aria-checked', 'false');
});

test('multiple tags show the last label and Backspace removes the last tag', () => {
  const onChange = rstest.fn();
  render(
    <Cascader
      options={options}
      multiple
      defaultValue={[['cn', 'sh'], ['us']]}
      onChange={onChange}
    />,
  );
  expect(screen.getByText('Shanghai')).toBeInTheDocument();
  expect(screen.getByText('USA')).toBeInTheDocument();
  fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Backspace' });
  expect(onChange.mock.calls[0][0]).toEqual([['cn', 'sh']]);
});

test('search honours limit and sort', async () => {
  render(
    <Cascader
      options={options}
      defaultOpen
      showSearch={{
        limit: 2,
        sort: (a, b) =>
          String(b.at(-1)?.label).localeCompare(String(a.at(-1)?.label)),
      }}
    />,
  );
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'a' } });
  await screen.findByText('China / Shanghai');
  const results = screen
    .getAllByRole('menuitemcheckbox')
    .map((node) => node.textContent);
  expect(results).toEqual(['China / Shanghai', 'USA / New York']);
});

test('keyboard Enter on a parent with changeOnSelect selects and closes', async () => {
  const onChange = rstest.fn();
  const onOpenChange = rstest.fn();
  render(
    <Cascader
      options={options}
      defaultOpen
      changeOnSelect
      onChange={onChange}
      onOpenChange={onOpenChange}
    />,
  );
  const input = screen.getByRole('combobox');
  await screen.findByText('China');
  fireEvent.keyDown(input, { key: 'ArrowDown', keyCode: 40, which: 40 });
  fireEvent.keyDown(input, { key: 'ArrowRight', keyCode: 39, which: 39 });
  fireEvent.keyDown(input, { key: 'ArrowLeft', keyCode: 37, which: 37 });
  fireEvent.keyDown(input, { key: 'Enter', keyCode: 13, which: 13 });
  expect(onChange.mock.calls[0][0]).toEqual(['cn']);
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
});

test('single mode opens the menus along the selected path', async () => {
  render(
    <Cascader options={options} defaultOpen defaultValue={['cn', 'hz']} />,
  );
  expect(await screen.findByText('Hangzhou')).toBeInTheDocument();
  expect(item('Hangzhou')).toHaveAttribute('aria-checked', 'true');
});

test('disableCheckbox rows cannot be checked by clicking the row', async () => {
  const onChange = rstest.fn();
  render(
    <Cascader options={options} multiple defaultOpen onChange={onChange} />,
  );
  fireEvent.click(await screen.findByText('USA'));
  fireEvent.click(screen.getByText('New York'));
  expect(onChange).not.toHaveBeenCalled();
});

test('keyboard confirmation respects disableCheckbox just like a pointer', async () => {
  const onChange = rstest.fn();
  render(
    <Cascader multiple options={options} defaultOpen onChange={onChange} />,
  );
  await screen.findByText('USA');
  const input = screen.getByRole('combobox');
  for (const key of ['ArrowUp', 'ArrowRight', 'Enter'])
    fireEvent.keyDown(input, { key });
  expect(onChange).not.toHaveBeenCalled();
});

test('a node with a disabled checkbox remains selectable in single mode', async () => {
  const onChange = rstest.fn();
  render(<Cascader options={options} defaultOpen onChange={onChange} />);
  fireEvent.click(await screen.findByText('USA'));
  fireEvent.click(screen.getByText('New York'));
  expect(onChange.mock.calls[0]?.[0]).toEqual(['us', 'ny']);
});

test('numeric and text paths have separate selection, tag and active identities', async () => {
  const onChange = rstest.fn();
  render(
    <Cascader
      multiple
      options={[
        { value: 1, label: 'Number' },
        { value: '1', label: 'String' },
      ]}
      defaultOpen
      onChange={onChange}
    />,
  );
  fireEvent.click(await screen.findByText('Number'));
  expect(onChange.mock.calls[0][0]).toEqual([[1]]);
  expect(item('String')).toHaveAttribute('aria-checked', 'false');
  expect(item('Number').id).not.toBe(item('String').id);
  fireEvent.click(item('String'));
  expect(onChange.mock.calls[1][0]).toEqual([[1], ['1']]);
  fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Backspace' });
  expect(onChange.mock.calls[2][0]).toEqual([[1]]);
});

test('ArrowRight loads the active lazy branch', async () => {
  const loadData = rstest.fn();
  const branch = { value: 'cn', label: 'China', isLeaf: false };
  render(<Cascader options={[branch]} defaultOpen loadData={loadData} />);
  await screen.findByText('China');
  const input = screen.getByRole('combobox');
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  fireEvent.keyDown(input, { key: 'ArrowRight' });
  expect(loadData).toHaveBeenCalledWith([branch]);
});

test('re-expanding a pending or loaded branch does not request it again', async () => {
  const loadData = rstest.fn();
  const branch = { value: 'cn', label: 'China', isLeaf: false, children: [] };
  const { rerender } = render(
    <Cascader options={[branch]} defaultOpen loadData={loadData} />,
  );
  fireEvent.click(await screen.findByText('China'));
  fireEvent.click(screen.getByText('China'));
  expect(loadData).toHaveBeenCalledTimes(1);
  rerender(<Cascader options={options} defaultOpen loadData={loadData} />);
  fireEvent.click(screen.getByText('China'));
  expect(loadData).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Shanghai')).toBeInTheDocument();
});

test('disabled Cascader stays closed even with a controlled open prop', () => {
  render(<Cascader disabled open options={options} />);
  expect(screen.getByRole('combobox')).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  expect(screen.queryByText('China')).toBeNull();
});

test('searching identical leaf values under different parents keeps one active result on click', async () => {
  const data = ['A', 'B'].map((value) => ({
    value,
    label: value,
    children: [{ value: 'city', label: 'City' }],
  }));
  render(
    <Cascader
      defaultOpen
      multiple
      showSearch={{ autoClearSearchValue: false }}
      options={data}
    />,
  );
  const input = screen.getByRole('combobox');
  fireEvent.change(input, { target: { value: 'city' } });
  fireEvent.click(await screen.findByText('B / City'));
  const result = item('B / City');
  expect(result).toHaveAttribute('data-tao-active');
  expect(item('A / City')).not.toHaveAttribute('data-tao-active');
  expect(input).toHaveAttribute('aria-activedescendant', result.id);
});

test('closed Cascader rerenders reuse memoized display values and skip optionRender', () => {
  const options = [
    {
      value: 'a',
      label: 'A',
      children: [{ value: 'a1', label: 'A1' }],
    },
  ];
  const value = [['a', 'a1']];
  const displayRender = rstest.fn((labels: string[]) => labels.join(' / '));
  const optionRender = rstest.fn((option: { label?: string }) => option.label);
  const { rerender } = render(
    <Cascader
      options={options}
      multiple
      value={value}
      displayRender={displayRender}
      optionRender={optionRender}
      placeholder="p1"
    />,
  );
  expect(displayRender).toHaveBeenCalledTimes(1);
  expect(optionRender).toHaveBeenCalledTimes(0);
  rerender(
    <Cascader
      options={options}
      multiple
      value={value}
      displayRender={displayRender}
      optionRender={optionRender}
      placeholder="p2"
    />,
  );
  expect(displayRender).toHaveBeenCalledTimes(1);
  expect(optionRender).toHaveBeenCalledTimes(0);
});
