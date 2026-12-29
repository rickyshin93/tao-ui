import { expect, rs, test } from '@rstest/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { KeyboardEvent } from 'react';
import { TaoProvider } from '../../src/provider/tao-provider';
import { HeadlessInputNumber } from '../../src/number-input/number-input';

test('native reset follows the current form owner of a headless number input', async () => {
  const field = (form: string) => (
    <>
      <form id="first" aria-label="First" />
      <form id="second" aria-label="Second" />
      <HeadlessInputNumber form={form} defaultValue="10" />
    </>
  );
  const view = render(field('first'));
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: '25' } });
  view.rerender(field('second'));
  await act(async () =>
    screen.getByRole<HTMLFormElement>('form', { name: 'First' }).reset(),
  );
  expect(input).toHaveValue('25');
  await act(async () =>
    screen.getByRole<HTMLFormElement>('form', { name: 'Second' }).reset(),
  );
  expect(input).toHaveValue('10');
});

test('a read-only number cannot be clamped by Enter or blur', () => {
  const onChange = rs.fn();
  const onBlur = rs.fn();
  render(
    <HeadlessInputNumber
      readOnly
      defaultValue="15"
      max={10}
      onBlur={onBlur}
      onChange={onChange}
    />,
  );
  const input = screen.getByRole('textbox');
  fireEvent.focus(input);
  fireEvent.keyDown(input, { key: 'Enter' });
  fireEvent.blur(input);
  expect(input).toHaveValue('15');
  expect(onChange).not.toHaveBeenCalled();
  expect(onBlur).toHaveBeenCalledExactlyOnceWith('15');
});

test('6.1 — renders single <input> inside <span> container', () => {
  const { container } = render(<HeadlessInputNumber value="" />);
  const root = container.firstChild as HTMLElement;
  expect(root.tagName).toBe('SPAN');
  expect(root.querySelectorAll('input')).toHaveLength(1);
});

test('6.2 — prefix renders before input with data-tao-prefix and is NOT in input value', () => {
  const { container } = render(<HeadlessInputNumber value="100" prefix="$" />);
  const root = container.firstChild as HTMLElement;
  const children = Array.from(root.children);
  expect(children[0].getAttribute('data-tao-prefix')).toBe('');
  expect(children[0].textContent).toBe('$');
  expect(children[1].tagName).toBe('INPUT');
  expect((children[1] as HTMLInputElement).value).toBe('100');
});

test('6.3 — suffix renders after input with data-tao-suffix', () => {
  const { container } = render(
    <HeadlessInputNumber value="100" suffix="USD" />,
  );
  const root = container.firstChild as HTMLElement;
  const children = Array.from(root.children);
  expect(children[0].tagName).toBe('INPUT');
  expect(children[1].getAttribute('data-tao-suffix')).toBe('');
  expect(children[1].textContent).toBe('USD');
});

test('6.4 — passes through native input attrs (id, name, placeholder, disabled, aria-label)', () => {
  const { container } = render(
    <HeadlessInputNumber
      value=""
      id="amount"
      name="amount-field"
      placeholder="Enter amount"
      disabled
      aria-label="Amount"
    />,
  );
  const input = container.querySelector('input') as HTMLInputElement;
  expect(input.id).toBe('amount');
  expect(input.name).toBe('amount-field');
  expect(input.placeholder).toBe('Enter amount');
  expect(input.disabled).toBe(true);
  expect(input.getAttribute('aria-label')).toBe('Amount');
});

test('6.5 — containerClassName goes to container, className goes to input', () => {
  const { container } = render(
    <HeadlessInputNumber
      value=""
      containerClassName="outer"
      className="inner"
    />,
  );
  const root = container.firstChild as HTMLElement;
  expect(root.className).toBe('outer');
  const input = container.querySelector('input') as HTMLInputElement;
  expect(input.className).toBe('inner');
});

test('headless numeric fields inherit disabled and honor a local override in the hook', () => {
  const onChange = rs.fn();
  render(
    <TaoProvider disabled>
      <HeadlessInputNumber aria-label="locked" />
      <HeadlessInputNumber
        aria-label="editable"
        disabled={false}
        onChange={onChange}
      />
    </TaoProvider>,
  );
  const input = screen.getByLabelText('editable');
  fireEvent.change(input, { target: { value: '1250' } });
  expect(onChange).toHaveBeenCalledExactlyOnceWith('1250');
  expect(input).toHaveValue('1,250');
  expect(screen.getByLabelText('locked')).toBeDisabled();
});

test('native focus and key handlers run alongside the numeric hook and can cancel Enter', () => {
  const onFocus = rs.fn();
  const onKeyDown = rs.fn((event: KeyboardEvent<HTMLInputElement>) =>
    event.preventDefault(),
  );
  render(
    <HeadlessInputNumber
      defaultValue="25"
      inputMode="text"
      padDecimalsOnBlur="always"
      onFocus={onFocus}
      onKeyDown={onKeyDown}
    />,
  );
  const input = screen.getByRole('textbox');
  fireEvent.focus(input);
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onFocus).toHaveBeenCalledTimes(1);
  expect(onKeyDown).toHaveBeenCalledTimes(1);
  expect(input).toHaveAttribute('inputmode', 'text');
  expect(input).toHaveValue('25');
  fireEvent.blur(input);
  expect(input).toHaveValue('25.00');
});
