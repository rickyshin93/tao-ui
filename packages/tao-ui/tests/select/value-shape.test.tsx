import { expect, rs, test } from '@rstest/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Select } from '../../src/components/select/select';

test('native reset ends an interrupted search composition before the next selection', async () => {
  const onChange = rs.fn();
  const { container } = render(
    <form>
      <Select
        mobile={false}
        showSearch
        options={[{ label: 'Apple', value: 'a' }]}
        onChange={onChange}
      />
    </form>,
  );
  const input = screen.getByRole('combobox');
  fireEvent.compositionStart(input);
  fireEvent.change(input, { target: { value: '苹' } });
  await act(async () => container.querySelector('form')!.reset());
  fireEvent.keyDown(input, { key: 'Enter' });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onChange).toHaveBeenCalledExactlyOnceWith('a', {
    label: 'Apple',
    value: 'a',
  });
});

test.each([true, false])(
  'Escape only requests one close from the searchable input (controlled=%s)',
  (controlled) => {
    const onOpenChange = rs.fn();
    const props = controlled ? { open: true } : { defaultOpen: true };
    render(
      <Select
        {...props}
        mobile={false}
        showSearch
        options={options}
        onOpenChange={onOpenChange}
      />,
    );
    const input = screen.getByRole('combobox');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  },
);

test.each([
  { key: 'ArrowDown', selected: undefined, expected: 'A' },
  { key: 'ArrowUp', selected: undefined, expected: 'C' },
  { key: 'ArrowDown', selected: 'b', expected: 'C' },
  { key: 'ArrowUp', selected: 'b', expected: 'A' },
])(
  '$key opens a searchable Select from $selected and highlights $expected',
  ({ key, selected, expected }) => {
    const onChange = rs.fn();
    render(
      <Select
        mobile={false}
        showSearch
        options={[
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B' },
          { value: 'c', label: 'C' },
        ]}
        defaultValue={selected}
        onChange={onChange}
      />,
    );
    const input = screen.getByRole('combobox');
    fireEvent.keyDown(input, { key });
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(
      document.getElementById(input.getAttribute('aria-activedescendant')!),
    ).toHaveTextContent(expected);
    expect(onChange).not.toHaveBeenCalled();
  },
);

test('multiple Select shows and removes values missing from options', async () => {
  const onChange = rs.fn();
  render(
    <Select
      mode="multiple"
      defaultValue={['ghost', 'a']}
      options={[{ label: 'A', value: 'a' }]}
      onChange={onChange}
    />,
  );
  const tags = document.querySelectorAll('[data-tao-select-tag]');
  expect([...tags].map((tag) => tag.textContent)).toEqual(['ghost', 'A']);

  await userEvent.click(
    tags[0].querySelector('[data-tao-select-tag-close]') as Element,
  );
  expect(onChange).toHaveBeenLastCalledWith(
    ['a'],
    [{ label: 'A', value: 'a' }],
  );
});

test('single Select shows a value missing from options instead of the placeholder', () => {
  render(
    <Select
      value="ghost"
      placeholder="Pick one"
      options={[{ label: 'A', value: 'a' }]}
    />,
  );
  expect(screen.queryByText('Pick one')).toBeNull();
  expect(screen.getByText('ghost')).toBeTruthy();
});

test.each([
  { name: 'desktop', mobile: false, showSearch: false },
  { name: 'searchable', mobile: false, showSearch: true },
  { name: 'mobile', mobile: true, showSearch: false },
])(
  'multiple $name Select submits every value under its name',
  ({ mobile, showSearch }) => {
    render(
      <form data-testid="form">
        <Select
          name="fruits"
          mode="multiple"
          mobile={mobile}
          showSearch={showSearch}
          defaultValue={['a', 'b']}
          options={[
            { label: 'A', value: 'a' },
            { label: 'B', value: 'b' },
          ]}
        />
      </form>,
    );
    const form = screen.getByTestId('form') as HTMLFormElement;
    expect(new FormData(form).getAll('fruits')).toEqual(['a', 'b']);
  },
);

const options = [
  { value: 'apple', label: 'Apple' },
  { value: 'pear', label: 'Pear' },
];

test('an uncontrolled single value becomes one full tag when switching modes', () => {
  const props = {
    mobile: false,
    showSearch: true,
    name: 'fruit',
    options,
    defaultValue: 'apple',
    onChange: rs.fn(),
  };
  const view = (multiple: boolean) => (
    <form>
      <Select {...props} mode={multiple ? 'multiple' : undefined} />
    </form>
  );
  const { rerender, container } = render(view(false));
  rerender(view(true));
  expect(container.querySelector('[data-tao-select-tag]')).toHaveTextContent(
    'Apple',
  );
  expect(
    new FormData(container.querySelector('form')!).getAll('fruit'),
  ).toEqual(['apple']);
  expect(props.onChange).not.toHaveBeenCalled();
});

test('switching back to single keeps only the first value without reviving dropped ones', () => {
  const props = {
    mobile: false,
    showSearch: true,
    name: 'fruit',
    options,
    defaultValue: ['pear', 'apple'],
    onChange: rs.fn(),
  };
  const view = (multiple: boolean) => (
    <form>
      <Select {...props} mode={multiple ? 'tags' : undefined} />
    </form>
  );
  const { rerender, container } = render(view(true));
  rerender(view(false));
  expect(screen.getByText('Pear')).toBeTruthy();
  expect(
    new FormData(container.querySelector('form')!).getAll('fruit'),
  ).toEqual(['pear']);
  rerender(view(true));
  expect(container.querySelectorAll('[data-tao-select-tag]')).toHaveLength(1);
  expect(props.onChange).not.toHaveBeenCalled();
});

test.each([
  { mobile: false, showSearch: true },
  { mobile: false, showSearch: false },
  { mobile: true, showSearch: false },
])(
  'native reset restores the default and submitted value without firing onChange ($mobile, $showSearch)',
  async (props) => {
    const onChange = rs.fn();
    const { container } = render(
      <form>
        <Select
          {...props}
          name="fruit"
          options={options}
          defaultValue="pear"
          allowClear
          onChange={onChange}
        />
      </form>,
    );
    const form = container.querySelector('form')!;
    const trigger = container.querySelector('[data-tao-select]')!;
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(trigger).not.toHaveTextContent('Pear');
    const cancel = (event: Event) => event.preventDefault();
    form.addEventListener('reset', cancel, { once: true });
    await act(async () => form.reset());
    expect(trigger).not.toHaveTextContent('Pear');
    await act(async () => form.reset());
    expect(trigger).toHaveTextContent('Pear');
    expect(new FormData(form).get('fruit')).toBe('pear');
    expect(onChange).toHaveBeenCalledTimes(1);
  },
);

test.each([
  { mobile: true, showSearch: true },
  { mobile: false, showSearch: true },
  { mobile: false, showSearch: false },
])(
  'clearing multiple selections preserves locked tags and their submitted values ($mobile, $showSearch)',
  (props) => {
    const locked = { value: 'fixed', label: 'Fixed', disabled: true };
    const onChange = rs.fn();
    const onClear = rs.fn();
    const { container } = render(
      <form>
        <Select
          {...props}
          allowClear
          mode="multiple"
          name="item"
          options={[locked, { value: 'x', label: 'Extra' }]}
          defaultValue={['fixed', 'x']}
          onChange={onChange}
          onClear={onClear}
        />
      </form>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith(['fixed'], [locked]);
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(
      new FormData(container.querySelector('form')!).getAll('item'),
    ).toEqual(['fixed']);
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
  },
);

test('native reset restores all selected values and clears the uncommitted search', async () => {
  const { container } = render(
    <form>
      <Select
        mobile={false}
        showSearch
        mode="multiple"
        options={options}
        name="fruit"
        defaultValue={['pear', 'apple']}
      />
    </form>,
  );
  const form = container.querySelector('form')!;
  fireEvent.click(container.querySelector('[data-tao-select-tag-close]')!);
  const input = screen.getByRole('combobox');
  fireEvent.change(input, { target: { value: 'ap' } });
  expect(new FormData(form).getAll('fruit')).toEqual(['apple']);
  await act(async () => form.reset());
  expect(new FormData(form).getAll('fruit')).toEqual(['pear', 'apple']);
  expect(input).toHaveValue('');
});

test('reset keeps the controlled single display and the submitted native value in sync', async () => {
  const onChange = rs.fn();
  const view = (value: string) => (
    <form>
      <Select
        mobile={false}
        options={options}
        name="fruit"
        value={value}
        onChange={onChange}
      />
    </form>
  );
  const { container, rerender } = render(view('apple'));
  rerender(view('pear'));
  const form = container.querySelector('form')!;
  expect(new FormData(form).get('fruit')).toBe('pear');
  await act(async () => form.reset());
  expect(container.querySelector('[data-tao-select]')).toHaveTextContent(
    'Pear',
  );
  expect(new FormData(form).get('fruit')).toBe('pear');
  expect(onChange).not.toHaveBeenCalled();
});
