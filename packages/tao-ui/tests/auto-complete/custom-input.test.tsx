import { expect, rs, test } from '@rstest/core';
import { fireEvent, render, screen } from '@testing-library/react';
import { AutoComplete } from '../../src/components/auto-complete/auto-complete';
import { Input } from '../../src/components/input/input';

const options = [{ value: 'alice', label: 'Alice' }];

test.each(['input', 'textarea', Input] as const)(
  'a read-only custom control keeps its text and read-only state (%#)',
  (Control) => {
    const onChange = rs.fn();
    render(
      <AutoComplete
        allowClear
        defaultValue="old"
        onChange={onChange}
        options={options}
      >
        <Control readOnly />
      </AutoComplete>,
    );
    const input = screen.getByRole('combobox');
    expect(input).toHaveAttribute('readonly');
    expect(input).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
    fireEvent.click(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(input).toHaveValue('old');
    expect(onChange).not.toHaveBeenCalled();
  },
);

test('AutoComplete preserves native constraints and focus order of the custom input', () => {
  render(
    <AutoComplete options={options}>
      <input maxLength={4} tabIndex={-1} autoComplete="postal-code" />
    </AutoComplete>,
  );
  const input = screen.getByRole('combobox');
  expect(input).toHaveAttribute('maxlength', '4');
  expect(input).toHaveAttribute('tabindex', '-1');
  expect(input).toHaveAttribute('autocomplete', 'postal-code');
});

test('custom input keeps its accessible name, description and validation state', () => {
  render(
    <>
      <span id="label">Customer</span>
      <span id="hint">Enter a code</span>
      <AutoComplete options={options}>
        <input
          aria-labelledby="label"
          aria-describedby="hint"
          aria-invalid
          aria-required
        />
      </AutoComplete>
    </>,
  );
  const input = screen.getByRole('combobox');
  expect(input).toHaveAccessibleName('Customer');
  expect(input).toHaveAccessibleDescription('Enter a code');
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(input).toHaveAttribute('aria-required', 'true');
});

test('preventing the custom input click cancels the popup action', () => {
  const onOpenChange = rs.fn();
  render(
    <AutoComplete options={options} onOpenChange={onOpenChange}>
      <input onClick={(event) => event.preventDefault()} />
    </AutoComplete>,
  );
  fireEvent.click(screen.getByRole('combobox'));
  expect(onOpenChange).not.toHaveBeenCalled();
});

test('replacing a filtered query resolves the option from the entire data set', () => {
  const change = rs.fn();
  const bob = { value: 'bob', label: 'Bob' };
  render(
    <AutoComplete
      filterOption
      options={[{ label: 'Group', options: [...options, bob] }]}
      onChange={change}
    />,
  );
  const input = screen.getByRole('combobox');
  fireEvent.change(input, { target: { value: 'alice' } });
  expect(screen.queryByText('Bob')).toBeNull();
  fireEvent.change(input, { target: { value: 'bob' } });
  expect(change).toHaveBeenLastCalledWith('bob', bob);
});

test('maxLength also applies when choosing an autocomplete suggestion', () => {
  const select = rs.fn();
  render(
    <AutoComplete
      defaultOpen
      maxLength={3}
      onSelect={select}
      options={options}
    />,
  );
  fireEvent.click(screen.getByText('Alice'));
  expect(screen.getByRole('combobox')).toHaveValue('');
  expect(select).not.toHaveBeenCalled();
});
