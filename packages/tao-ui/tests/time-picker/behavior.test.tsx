import { expect, rstest, test } from '@rstest/core';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import dayjs from 'dayjs';
import { createRef } from 'react';
import {
  TimePicker,
  type TimeRangePickerRef,
} from '../../src/components/time-picker/time-picker';

const hours = () => screen.findByRole('listbox', { name: 'Select an hour' });
const option = (list: HTMLElement, name: string) =>
  within(list).getByRole('option', { name });

test.each([0, 1])(
  'filling missing range endpoint %s uses the date of the existing time',
  (index) => {
    const existing = dayjs()
      .startOf('day')
      .add(index === 0 ? 1 : -1, 'day');
    const change = rstest.fn();
    render(
      <TimePicker.RangePicker
        format="HH:mm"
        defaultValue={
          index === 0 ? [null, existing.hour(9)] : [existing.hour(17), null]
        }
        onChange={change}
      />,
    );
    const inputs = screen.getAllByRole('textbox');
    fireEvent.focus(inputs[index]);
    fireEvent.change(inputs[index], {
      target: { value: index === 0 ? '17:00' : '09:00' },
    });
    fireEvent.keyDown(inputs[index], { key: 'Enter' });
    fireEvent.keyDown(inputs[1 - index], { key: 'Enter' });
    expect(change).toHaveBeenCalledExactlyOnceWith(
      [existing.hour(9), existing.hour(17)],
      ['09:00', '17:00'],
    );
  },
);

test('auto-order checks disabledTime against the opposite endpoint of the final range', () => {
  const change = rstest.fn();
  const today = dayjs().startOf('day');
  render(
    <TimePicker.RangePicker
      format="HH:mm"
      defaultValue={[today.hour(9), today.hour(18)]}
      disabledTime={(_, side, { from }) => ({
        disabledHours: () =>
          side === 'end' && from?.hour() === 18 ? [20] : [],
      })}
      onChange={change}
    />,
  );
  const [start, end] = screen.getAllByRole('textbox');
  fireEvent.focus(start);
  fireEvent.change(start, { target: { value: '20:00' } });
  fireEvent.keyDown(start, { key: 'Enter' });
  fireEvent.keyDown(end, { key: 'Enter' });
  expect(change).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'OK' })).toBeDisabled();
});

test('choosing minutes after the selected PM hour becomes unavailable stays in PM', async () => {
  render(
    <TimePicker
      defaultOpen
      format="h:mm a"
      defaultValue={dayjs().hour(13).minute(0)}
      disabledTime={() => ({ disabledHours: () => [13] })}
    />,
  );
  const minutes = await screen.findByRole('listbox', {
    name: 'Select a minute',
  });
  fireEvent.click(option(minutes, '15 minutes'));
  expect(screen.getByRole('textbox')).toHaveValue('12:15 pm');
});

test('a new panel selection never includes invisible wall-clock seconds and milliseconds', () => {
  rstest.useFakeTimers();
  try {
    rstest.setSystemTime(new Date(2026, 5, 10, 9, 30, 21, 457));
    const change = rstest.fn();
    render(<TimePicker defaultOpen format="HH:mm" onChange={change} />);
    fireEvent.click(
      option(
        screen.getByRole('listbox', { name: 'Select an hour' }),
        '13 hours',
      ),
    );
    fireEvent.click(
      option(
        screen.getByRole('listbox', { name: 'Select a minute' }),
        '15 minutes',
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(change.mock.calls[0][0].format('HH:mm:ss.SSS')).toBe('13:15:00.000');
  } finally {
    rstest.useRealTimers();
  }
});

test('typing a valid time and pressing Enter commits it', async () => {
  const change = rstest.fn();
  render(
    <TimePicker
      defaultValue={dayjs('2026-11-04T09:30:00')}
      format="HH:mm"
      onChange={change}
    />,
  );
  const input = screen.getByRole('textbox');
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: '10:45' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  await waitFor(() => expect(change).toHaveBeenCalledTimes(1));
  expect(change.mock.calls[0][0].format('HH:mm')).toBe('10:45');
  expect(change.mock.calls[0][1]).toBe('10:45');
  expect(input).toHaveValue('10:45');
});

test('invalid typed text is discarded on blur', async () => {
  const change = rstest.fn();
  render(
    <TimePicker
      defaultValue={dayjs('2026-11-04T09:30:00')}
      format="HH:mm"
      onChange={change}
    />,
  );
  const input = screen.getByRole('textbox');
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: '25:99' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  fireEvent.blur(input);
  await waitFor(() => expect(input).toHaveValue('09:30'));
  expect(change).not.toHaveBeenCalled();
});

test('use12Hours shows a meridiem column and maps PM onto the 24-hour value', async () => {
  const change = rstest.fn();
  render(
    <TimePicker
      use12Hours
      format="h:mm a"
      defaultValue={dayjs('2026-11-04T09:30:00')}
      onChange={change}
    />,
  );
  expect(screen.getByRole('textbox')).toHaveValue('9:30 am');
  fireEvent.click(screen.getByRole('textbox'));
  const hourList = await hours();
  expect(within(hourList).getAllByRole('option')).toHaveLength(12);
  const meridiem = screen.getByRole('listbox', { name: 'Select a meridiem' });
  fireEvent.click(within(meridiem).getByRole('option', { name: /pm/i }));
  fireEvent.click(screen.getByRole('button', { name: 'OK' }));
  await waitFor(() => expect(change).toHaveBeenCalledTimes(1));
  expect(change.mock.calls[0][0].format('HH:mm')).toBe('21:30');
  expect(change.mock.calls[0][1]).toBe('9:30 pm');
});

test('hideDisabledOptions removes disabled hours from the column', async () => {
  render(
    <TimePicker
      open
      format="HH:mm"
      hideDisabledOptions
      disabledTime={() => ({
        disabledHours: () => [0, 1, 2, 3, 4, 5, 6, 7, 8, 19, 20, 21, 22, 23],
      })}
    />,
  );
  const hourList = await hours();
  expect(within(hourList).getAllByRole('option')).toHaveLength(10);
  expect(
    within(hourList).queryByRole('option', { name: '8 hours' }),
  ).toBeNull();
});

test('needConfirm={false} hides OK and commits the selection when focus leaves', async () => {
  const change = rstest.fn();
  render(
    <TimePicker
      needConfirm={false}
      format="HH:mm"
      defaultValue={dayjs('2026-11-04T09:30:00')}
      onChange={change}
    />,
  );
  const input = screen.getByRole('textbox');
  fireEvent.click(input);
  fireEvent.click(option(await hours(), '11 hours'));
  expect(input).toHaveValue('11:30');
  expect(screen.queryByRole('button', { name: 'OK' })).toBeNull();
  fireEvent.blur(input);
  await waitFor(() => expect(change).toHaveBeenCalledTimes(1));
  expect(change.mock.calls[0][1]).toBe('11:30');
});

test('Escape discards an unconfirmed panel selection', async () => {
  const change = rstest.fn();
  render(
    <TimePicker
      format="HH:mm"
      defaultValue={dayjs('2026-11-04T09:30:00')}
      onChange={change}
    />,
  );
  const input = screen.getByRole('textbox');
  fireEvent.click(input);
  fireEvent.click(option(await hours(), '11 hours'));
  expect(input).toHaveValue('11:30');
  fireEvent.keyDown(input, { key: 'Escape' });
  await waitFor(() => expect(input).toHaveValue('09:30'));
  expect(change).not.toHaveBeenCalled();
});

test('an empty picker fills the other units from defaultOpenValue', async () => {
  const change = rstest.fn();
  render(
    <TimePicker
      format="HH:mm:ss"
      defaultOpenValue={dayjs('2026-11-04T00:00:00')}
      onChange={change}
    />,
  );
  fireEvent.click(screen.getByRole('textbox'));
  fireEvent.click(option(await hours(), '15 hours'));
  fireEvent.click(screen.getByRole('button', { name: 'OK' }));
  await waitFor(() => expect(change).toHaveBeenCalledTimes(1));
  expect(change.mock.calls[0][1]).toBe('15:00:00');
});

test('changing the hour snaps disabled minutes to the closest valid minute', async () => {
  const change = rstest.fn();
  render(
    <TimePicker
      format="HH:mm"
      defaultValue={dayjs('2026-11-04T13:45:00')}
      disabledTime={() => ({
        disabledMinutes: (hour) =>
          hour === 15 ? Array.from({ length: 30 }, (_, i) => i + 30) : [],
      })}
      onChange={change}
    />,
  );
  fireEvent.click(screen.getByRole('textbox'));
  fireEvent.click(option(await hours(), '15 hours'));
  fireEvent.click(screen.getByRole('button', { name: 'OK' }));
  await waitFor(() => expect(change).toHaveBeenCalledTimes(1));
  expect(change.mock.calls[0][1]).toBe('15:29');
});

test('the Now button commits the current time', async () => {
  const change = rstest.fn();
  render(<TimePicker format="HH:mm" onChange={change} />);
  fireEvent.click(screen.getByRole('textbox'));
  await hours();
  fireEvent.click(screen.getByRole('button', { name: 'Now' }));
  await waitFor(() => expect(change).toHaveBeenCalledTimes(1));
  expect(
    Math.abs(change.mock.calls[0][0].diff(dayjs(), 'minute')),
  ).toBeLessThanOrEqual(1);
});

test('column options support ArrowDown and Enter', async () => {
  const change = rstest.fn();
  render(
    <TimePicker
      needConfirm={false}
      format="HH:mm"
      defaultValue={dayjs('2026-11-04T09:30:00')}
      onChange={change}
    />,
  );
  fireEvent.click(screen.getByRole('textbox'));
  const hourList = await hours();
  const nine = option(hourList, '9 hours');
  expect(nine).toHaveAttribute('aria-selected', 'true');
  expect(nine.tabIndex).toBe(0);
  fireEvent.keyDown(nine, { key: 'ArrowDown' });
  const ten = option(hourList, '10 hours');
  await waitFor(() => expect(ten.tabIndex).toBe(0));
  fireEvent.keyDown(ten, { key: 'Enter' });
  await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue('10:30'));
  expect(ten).toHaveAttribute('aria-selected', 'true');
});

test('RangePicker confirms the start, moves to the end and submits both', async () => {
  const change = rstest.fn();
  const positions: string[] = [];
  render(
    <TimePicker.RangePicker
      format="HH:mm"
      defaultValue={[
        dayjs('2026-11-04T09:00:00'),
        dayjs('2026-11-04T18:00:00'),
      ]}
      disabledTime={(_date, position) => {
        positions.push(position);
        return {};
      }}
      onChange={change}
    />,
  );
  const [start, end] = screen.getAllByRole('textbox');
  fireEvent.mouseDown(start);
  fireEvent.click(start);
  fireEvent.focus(start);
  fireEvent.click(option(await hours(), '10 hours'));
  fireEvent.click(screen.getByRole('button', { name: 'OK' }));
  await waitFor(() => expect(end).toHaveFocus());
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(option(await hours(), '19 hours'));
  fireEvent.click(screen.getByRole('button', { name: 'OK' }));
  await waitFor(() => expect(change).toHaveBeenCalledTimes(1));
  expect(change.mock.calls[0][1]).toEqual(['10:00', '19:00']);
  expect(positions).toContain('start');
  expect(positions).toContain('end');
});

test('RangePicker confirming the end first moves to the start before submitting', async () => {
  const change = rstest.fn();
  const ref = createRef<TimeRangePickerRef>();
  render(
    <TimePicker.RangePicker
      ref={ref}
      format="HH:mm"
      defaultValue={[
        dayjs('2026-11-04T09:00:00'),
        dayjs('2026-11-04T18:00:00'),
      ]}
      onChange={change}
    />,
  );
  const [start, end] = screen.getAllByRole('textbox');
  act(() => ref.current?.focus({ index: 1 }));
  expect(end).toHaveFocus();
  fireEvent.change(end, { target: { value: '17:15' } });
  fireEvent.keyDown(end, { key: 'Enter' });
  await waitFor(() => expect(start).toHaveFocus());
  expect(change).not.toHaveBeenCalled();
  fireEvent.keyDown(start, { key: 'Enter' });
  await waitFor(() => expect(change).toHaveBeenCalledTimes(1));
  expect(change.mock.calls[0][1]).toEqual(['09:00', '17:15']);
});

test('RangePicker disables OK until the active end has a value', async () => {
  render(<TimePicker.RangePicker format="HH:mm" />);
  const [start] = screen.getAllByRole('textbox');
  fireEvent.click(start);
  await hours();
  expect(screen.getByRole('button', { name: 'OK' })).toBeDisabled();
  fireEvent.click(option(await hours(), '8 hours'));
  expect(screen.getByRole('button', { name: 'OK' })).not.toBeDisabled();
});

test('RangePicker orders a start later than the end', async () => {
  const change = rstest.fn();
  render(
    <TimePicker.RangePicker
      format="HH:mm"
      defaultValue={[
        dayjs('2026-11-04T09:00:00'),
        dayjs('2026-11-04T18:00:00'),
      ]}
      onChange={change}
    />,
  );
  const [start] = screen.getAllByRole('textbox');
  fireEvent.focus(start);
  fireEvent.change(start, { target: { value: '20:00' } });
  fireEvent.keyDown(start, { key: 'Enter' });
  const end = screen.getAllByRole('textbox')[1];
  await waitFor(() => expect(end).toHaveFocus());
  fireEvent.keyDown(end, { key: 'Enter' });
  await waitFor(() => expect(change).toHaveBeenCalledTimes(1));
  expect(change.mock.calls[0][1]).toEqual(['18:00', '20:00']);
});

test('an invalid edit cannot confirm the previous valid text with OK', async () => {
  const change = rstest.fn();
  render(<TimePicker format="HH:mm" onChange={change} />);
  const input = screen.getByRole('textbox');
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: '10:45' } });
  fireEvent.change(input, { target: { value: '10:4' } });
  const ok = await screen.findByRole('button', { name: 'OK' });
  fireEvent.click(ok);
  expect(change).not.toHaveBeenCalled();
  expect(ok).toBeDisabled();
});

test('blur does not auto-submit a stale draft after typing a disabled time', async () => {
  const change = rstest.fn();
  render(
    <TimePicker
      format="HH:mm"
      defaultValue={dayjs().hour(8).minute(0)}
      disabledTime={() => ({ disabledHours: () => [11] })}
      needConfirm={false}
      onChange={change}
    />,
  );
  const input = screen.getByRole('textbox');
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: '10:45' } });
  fireEvent.change(input, { target: { value: '11:45' } });
  fireEvent.blur(input);
  await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'false'));
  expect(change).not.toHaveBeenCalled();
  expect(input).toHaveValue('08:00');
});

test('clearing an open picker discards panel edits even on later blur', async () => {
  const change = rstest.fn();
  render(
    <TimePicker
      format="HH:mm"
      defaultValue={dayjs().hour(9)}
      needConfirm={false}
      allowClear={{ label: 'Clear clock' }}
      onChange={change}
    />,
  );
  const input = screen.getByRole('textbox');
  fireEvent.click(input);
  fireEvent.click(option(await hours(), '11 hours'));
  fireEvent.click(screen.getByRole('button', { name: 'Clear clock' }));
  expect(input).toHaveValue('');
  fireEvent.blur(input);
  await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'false'));
  expect(change).toHaveBeenCalledTimes(1);
  expect(change).toHaveBeenCalledWith(null, null);
});

test('closing a controlled picker externally discards its unconfirmed draft', async () => {
  const value = dayjs().hour(9).minute(30);
  const { rerender } = render(<TimePicker open value={value} format="HH:mm" />);
  fireEvent.click(option(await hours(), '11 hours'));
  rerender(<TimePicker open={false} value={value} format="HH:mm" />);
  expect(screen.getByRole('textbox')).toHaveValue('09:30');
});

test('disabling an open picker drops edits and keeps it closed on re-enable', () => {
  const { rerender } = render(<TimePicker format="HH:mm" />);
  const input = screen.getByRole('textbox');
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: '10:45' } });
  rerender(<TimePicker format="HH:mm" disabled />);
  expect(input).toHaveValue('');
  rerender(<TimePicker format="HH:mm" />);
  expect(input).toHaveAttribute('aria-expanded', 'false');
});

test('time range ordering compares typed times on the same day as panel selections', async () => {
  const change = rstest.fn();
  const yesterday = dayjs().subtract(1, 'day').startOf('day');
  render(
    <TimePicker.RangePicker
      format="HH:mm"
      defaultValue={[yesterday.hour(9), yesterday.hour(18)]}
      onChange={change}
    />,
  );
  const [start, end] = screen.getAllByRole('textbox');
  fireEvent.focus(start);
  fireEvent.change(start, { target: { value: '10:45' } });
  fireEvent.keyDown(start, { key: 'Enter' });
  await waitFor(() => expect(end).toHaveFocus());
  fireEvent.keyDown(end, { key: 'Enter' });
  expect(change.mock.calls[0][1]).toEqual(['10:45', '18:00']);
  expect(change.mock.calls[0][0][0].isSame(yesterday, 'day')).toBe(true);
});

test('an open range starts on its enabled endpoint and clear cannot erase a locked value', async () => {
  const change = rstest.fn();
  const today = dayjs().startOf('day');
  render(
    <TimePicker.RangePicker
      defaultOpen
      disabled={[true, false]}
      defaultValue={[today.hour(9), today.hour(18)]}
      format="HH:mm"
      allowClear={{ label: 'Clear range' }}
      onChange={change}
    />,
  );
  fireEvent.click(option(await hours(), '19 hours'));
  const [start, end] = screen.getAllByRole('textbox');
  expect(start).toHaveValue('09:00');
  expect(end).toHaveValue('19:00');
  expect(screen.queryByRole('button', { name: 'Clear range' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'OK' }));
  expect(change.mock.calls[0][1]).toEqual(['09:00', '19:00']);
});

test('an hour with every minute disabled cannot be submitted', async () => {
  const change = rstest.fn();
  render(
    <TimePicker
      format="HH:mm"
      disabledTime={() => ({
        disabledMinutes: (hour) =>
          hour === 11 ? Array.from({ length: 60 }, (_, i) => i) : [],
      })}
      onChange={change}
    />,
  );
  fireEvent.click(screen.getByRole('textbox'));
  fireEvent.click(option(await hours(), '11 hours'));
  fireEvent.click(screen.getByRole('button', { name: 'OK' }));
  expect(change).not.toHaveBeenCalled();
});

test('switching to PM never falls back into AM when the target hour is disabled', async () => {
  render(
    <TimePicker
      format="h:mm a"
      defaultValue={dayjs().hour(1).minute(0)}
      disabledTime={() => ({ disabledHours: () => [12, 13] })}
    />,
  );
  fireEvent.click(screen.getByRole('textbox'));
  const list = await screen.findByRole('listbox', {
    name: 'Select a meridiem',
  });
  fireEvent.click(within(list).getByRole('option', { name: /pm/i }));
  expect(screen.getByRole('textbox')).toHaveValue('2:00 pm');
});

test('disabledTime evaluates the proposed typed time, not the previous value', () => {
  const change = rstest.fn();
  render(
    <TimePicker
      format="HH:mm"
      defaultValue={dayjs().hour(9)}
      disabledTime={(date) => ({
        disabledHours: () => (date.hour() === 10 ? [10] : []),
      })}
      onChange={change}
    />,
  );
  const input = screen.getByRole('textbox');
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: '10:45' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(change).not.toHaveBeenCalled();
});

test('clearing an optional endpoint by typing commits an empty end', async () => {
  const change = rstest.fn();
  const today = dayjs().startOf('day');
  render(
    <TimePicker.RangePicker
      defaultValue={[today.hour(9), today.hour(18)]}
      allowEmpty={[false, true]}
      format="HH:mm"
      onChange={change}
    />,
  );
  const [start, end] = screen.getAllByRole('textbox');
  fireEvent.focus(end);
  fireEvent.change(end, { target: { value: '' } });
  fireEvent.keyDown(end, { key: 'Enter' });
  await waitFor(() => expect(start).toHaveFocus());
  fireEvent.keyDown(start, { key: 'Enter' });
  expect(change).toHaveBeenCalledWith([today.hour(9), null], ['09:00', '']);
});

test('range auto-ordering cannot move an editable time into a locked endpoint', () => {
  const change = rstest.fn();
  const today = dayjs().startOf('day');
  render(
    <TimePicker.RangePicker
      format="HH:mm"
      defaultValue={[today.hour(9), today.hour(18)]}
      disabled={[true, false]}
      onChange={change}
    />,
  );
  const [, end] = screen.getAllByRole('textbox');
  fireEvent.focus(end);
  fireEvent.change(end, { target: { value: '08:00' } });
  fireEvent.keyDown(end, { key: 'Enter' });
  expect(change).not.toHaveBeenCalled();
});

test('retaining invalid text on blur does not make the old value confirmable on reopen', async () => {
  const ok = rstest.fn();
  render(
    <TimePicker
      defaultValue={dayjs().hour(8)}
      preserveInvalidOnBlur
      format="HH:mm"
      onOk={ok}
    />,
  );
  const input = screen.getByRole('textbox');
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: 'invalid' } });
  fireEvent.blur(input);
  await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'false'));
  expect(input).toHaveValue('invalid');
  fireEvent.focus(input);
  fireEvent.click(await screen.findByRole('button', { name: 'OK' }));
  expect(ok).not.toHaveBeenCalled();
});

test('a controlled time range keeps untouched endpoints in sync during edits', async () => {
  const today = dayjs().startOf('day');
  const { rerender } = render(
    <TimePicker.RangePicker
      open
      format="HH:mm"
      value={[today.hour(8), today.hour(17)]}
    />,
  );
  fireEvent.click(option(await hours(), '9 hours'));
  rerender(
    <TimePicker.RangePicker
      open
      format="HH:mm"
      value={[today.hour(8), today.hour(18)]}
    />,
  );
  expect(screen.getAllByRole('textbox')[1]).toHaveValue('18:00');
});

test.each([
  ['HH:mm', '11:01:00.000'],
  ['HH:mm:ss', '11:01:37.000'],
  ['HH:mm:ss.SSS', '11:01:37.321'],
])('Now commits only the units shown by %s', (format, expected) => {
  rstest.useFakeTimers();
  try {
    rstest.setSystemTime(new Date(2026, 11, 12, 11, 1, 37, 321));
    const change = rstest.fn();
    render(<TimePicker open format={format} onChange={change} />);
    fireEvent.click(screen.getByRole('button', { name: 'Now' }));
    expect(change.mock.calls[0]?.[0].format('HH:mm:ss.SSS')).toBe(expected);
  } finally {
    rstest.useRealTimers();
  }
});

test('Now checks disabled times at the precision that will be submitted', () => {
  rstest.useFakeTimers();
  try {
    rstest.setSystemTime(new Date(2026, 11, 12, 9, 59, 31));
    render(
      <TimePicker
        open
        format="HH:mm"
        disabledTime={() => ({ disabledSeconds: () => [0] })}
      />,
    );
    expect(screen.getByRole('button', { name: 'Now' })).toBeDisabled();
  } finally {
    rstest.useRealTimers();
  }
});

test('changing visible minutes preserves the existing hidden seconds and milliseconds', () => {
  const change = rstest.fn();
  render(
    <TimePicker
      open
      format="HH:mm"
      defaultValue={dayjs('2026-12-12T09:30:37.321')}
      secondStep={10}
      onChange={change}
    />,
  );
  fireEvent.click(screen.getByRole('option', { name: '15 minutes' }));
  fireEvent.click(screen.getByRole('button', { name: 'OK' }));
  expect(change.mock.calls[0]?.[0].format('HH:mm:ss.SSS')).toBe('09:15:37.321');
});

test.each([
  ['09:15', '09:15:37.321'],
  ['09:15:52', '09:15:52.321'],
])(
  'typed time %s preserves only units absent from the matching format',
  (text, expected) => {
    const change = rstest.fn();
    render(
      <TimePicker
        open
        format={['HH:mm', 'HH:mm:ss']}
        defaultValue={dayjs('2026-12-12T09:30:37.321')}
        onChange={change}
      />,
    );
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: text } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(change.mock.calls[0]?.[0].format('HH:mm:ss.SSS')).toBe(expected);
  },
);

test('a minute selection cannot bypass a disabled time by editing hidden units', () => {
  render(
    <TimePicker
      open
      format="HH:mm"
      disabledTime={() => ({ disabledSeconds: () => [0] })}
    />,
  );
  fireEvent.click(screen.getByRole('option', { name: '15 minutes' }));
  expect(screen.getByRole('button', { name: 'OK' })).toBeDisabled();
});

test('Now reads the clock at click time, including disabled intervals', () => {
  rstest.useFakeTimers();
  try {
    rstest.setSystemTime(new Date(2026, 11, 12, 9, 59));
    const change = rstest.fn();
    render(
      <TimePicker
        open
        format="HH:mm"
        disabledTime={() => ({ disabledHours: () => [10] })}
        onChange={change}
      />,
    );
    const now = screen.getByRole('button', { name: 'Now' });
    rstest.setSystemTime(new Date(2026, 11, 12, 10, 0));
    fireEvent.click(now);
    expect(change).not.toHaveBeenCalled();
    rstest.setSystemTime(new Date(2026, 11, 12, 11, 1));
    fireEvent.click(now);
    expect(change.mock.calls[0]?.[1]).toBe('11:01');
  } finally {
    rstest.useRealTimers();
  }
});

test('a changed controlled value replaces an open draft before it can be confirmed', () => {
  const onChange = rstest.fn();
  const picker = (hour: number) => (
    <TimePicker
      open
      format="HH:mm"
      value={dayjs('2026-11-04T09:30:00').hour(hour)}
      onChange={onChange}
    />
  );
  const { rerender } = render(picker(9));
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: '11:45' } });
  rerender(picker(9));
  expect(input).toHaveValue('11:45');
  rerender(picker(12));
  expect(input).toHaveValue('12:30');
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onChange).not.toHaveBeenCalled();
});

test('a time range drops an edit on an endpoint that was locked and unlocked', () => {
  const picker = (disabled: boolean) => (
    <TimePicker.RangePicker
      open
      format="HH:mm"
      defaultValue={[
        dayjs('2026-11-04T08:30:00'),
        dayjs('2026-11-04T17:30:00'),
      ]}
      disabled={[disabled, false]}
    />
  );
  const { rerender } = render(picker(false));
  const [start] = screen.getAllByRole('textbox');
  fireEvent.change(start, { target: { value: '11:45' } });
  expect(start).toHaveValue('11:45');
  rerender(picker(true));
  expect(start).toHaveValue('08:30');
  rerender(picker(false));
  expect(start).toHaveValue('08:30');
});
