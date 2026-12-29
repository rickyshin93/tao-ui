import { expect, rs, test } from '@rstest/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { InputNumber } from '../../src/components/input-number/input-number';

test('native reset discards a rejected controlled numeric draft while focused', async () => {
  const onChange = rs.fn();
  const { container } = render(
    <form>
      <InputNumber value="0.25" isPercentage onChange={onChange} />
    </form>,
  );
  const input = screen.getByRole('textbox');
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: '55' } });
  expect(input).toHaveValue('55');
  const form = container.querySelector('form')!;
  form.addEventListener('reset', (event) => event.preventDefault(), {
    once: true,
  });
  await act(async () => form.reset());
  expect(input).toHaveValue('55');
  await act(async () => form.reset());
  expect(input).toHaveValue('25');
  expect(onChange).toHaveBeenCalledExactlyOnceWith('0.55');
});

test('Backspace during composition does not move the numeric input caret', () => {
  render(<InputNumber defaultValue="1234" />);
  const input = screen.getByRole<HTMLInputElement>('textbox');
  input.setSelectionRange(2, 2);
  fireEvent.keyDown(input, { key: 'Backspace', isComposing: true });

  expect(input.selectionStart).toBe(2);
  expect(input.selectionEnd).toBe(2);
});

test('Backspace keeps a selected range starting after a grouping separator', () => {
  render(<InputNumber defaultValue="1234" thousandsSeparator="," />);
  const input = screen.getByRole<HTMLInputElement>('textbox');
  expect(input).toHaveValue('1,234');
  act(() => input.focus());
  input.setSelectionRange(2, 4);
  fireEvent.keyDown(input, { key: 'Backspace' });
  expect([input.selectionStart, input.selectionEnd]).toEqual([2, 4]);
});

test('a clamped number keeps the requested decimal padding without crossing the bound', () => {
  const onChange = rs.fn();
  const view = render(
    <InputNumber
      value="12"
      max={10}
      decimalPlaces={2}
      padDecimalsOnBlur="always"
      onChange={onChange}
    />,
  );
  const input = screen.getByRole('textbox');
  fireEvent.blur(input);
  expect(input).toHaveValue('10.00');
  expect(onChange).toHaveBeenLastCalledWith('10.00');

  view.rerender(
    <InputNumber
      value="0"
      min={1.5}
      decimalPlaces={0}
      padDecimalsOnBlur="always"
      onChange={onChange}
    />,
  );
  fireEvent.blur(input);
  expect(input).toHaveValue('1.5');
  expect(onChange).toHaveBeenLastCalledWith('1.5');
});
