import { expect, rs, test } from '@rstest/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import dayjs from 'dayjs';
import { createRef } from 'react';
import { Form } from '../../src/components/form';
import {
  TimePicker,
  type TimeRangePickerRef,
} from '../../src/components/time-picker/time-picker';

test.each([true, false])(
  'default focus skips the locked start (autoFocus=%s)',
  (autoFocus) => {
    const ref = createRef<TimeRangePickerRef>();
    render(
      <TimePicker.RangePicker
        ref={ref}
        disabled={[true, false]}
        autoFocus={autoFocus}
      />,
    );
    if (!autoFocus) act(() => ref.current?.focus());
    expect(screen.getAllByRole('textbox')[1]).toHaveFocus();
  },
);

test.each([0, 1])(
  'a locked endpoint supplies the constraint for the other input (%s)',
  (locked) => {
    const change = rs.fn();
    const today = dayjs().startOf('day');
    render(
      <TimePicker.RangePicker
        disabled={[locked === 0, locked === 1]}
        defaultValue={[today.hour(8), today.hour(18)]}
        format="HH:mm"
        disabledTime={(_, __, { from }) => ({
          disabledHours: () => (from ? [12] : []),
        })}
        onChange={change}
      />,
    );
    const input = screen.getAllByRole('textbox')[1 - locked];
    act(() => input.focus());
    fireEvent.change(input, { target: { value: '12:00' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(change).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'OK' })).toBeDisabled();
  },
);

test('ArrowDown requests reopening from an already focused, closed input', () => {
  const open = rs.fn();
  render(<TimePicker open={false} onOpenChange={open} />);
  const input = screen.getByRole('textbox');
  act(() => input.focus());
  open.mockClear();
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  expect(open).toHaveBeenCalledExactlyOnceWith(true);
});

test.each([false, true])(
  'the input points to the time panel only while open (range=%s)',
  (range) => {
    const example = (open: boolean) =>
      range ? (
        <TimePicker.RangePicker open={open} />
      ) : (
        <TimePicker open={open} />
      );
    const view = render(example(true));
    const popup = screen.getByRole('dialog');
    for (const field of screen.getAllByRole('textbox'))
      expect(
        document.getElementById(field.getAttribute('aria-controls')!),
      ).toBe(popup);
    view.rerender(example(false));
    for (const field of screen.getAllByRole('textbox'))
      expect(field).not.toHaveAttribute('aria-controls');
  },
);

test('keyboard movement from the time input to its popup does not validate before leaving', async () => {
  const validator = rs.fn(async () => {});
  render(
    <Form>
      <Form.Item name="time" rules={[{ validator }]} validateTrigger="onBlur">
        <TimePicker format="HH:mm" />
      </Form.Item>
      <button type="button">Next</button>
    </Form>,
  );
  const input = screen.getByRole('textbox');
  await act(async () => input.focus());
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  expect(document.activeElement).toHaveAttribute('role', 'option');
  expect(validator).not.toHaveBeenCalled();
  await act(async () => screen.getByText('Next').focus());
  expect(validator).toHaveBeenCalledOnce();
});

test('automatic submission delivers the edited time before blur validation', async () => {
  const validator = rs.fn(async (_rule: unknown, _value: unknown) => {});
  const change = rs.fn();
  render(
    <Form>
      <Form.Item name="time" rules={[{ validator }]} validateTrigger="onBlur">
        <TimePicker format="HH:mm" needConfirm={false} onChange={change} />
      </Form.Item>
      <button type="button">Next</button>
    </Form>,
  );
  const input = screen.getByRole('textbox');
  await act(async () => input.focus());
  fireEvent.change(input, { target: { value: '13:24' } });
  await act(async () => screen.getByText('Next').focus());
  expect(change).toHaveBeenCalledOnce();
  expect(validator).toHaveBeenCalledOnce();
  expect(validator.mock.calls[0][1]).toEqual(change.mock.calls[0][0]);
});

test.each([true, false])(
  'a closed controlled popup cannot keep uncommitted input after blur (valid=%s)',
  (valid) => {
    const change = rs.fn();
    render(
      <>
        <TimePicker
          format="HH:mm"
          open={false}
          defaultValue={dayjs().hour(9).minute(0)}
          onChange={change}
        />
        <button type="button">Next</button>
      </>,
    );
    const input = screen.getByRole('textbox');
    act(() => input.focus());
    fireEvent.change(input, { target: { value: valid ? '14:00' : 'bad' } });
    act(() => screen.getByText('Next').focus());
    expect(input).toHaveValue('09:00');
    expect(change).not.toHaveBeenCalled();
  },
);
