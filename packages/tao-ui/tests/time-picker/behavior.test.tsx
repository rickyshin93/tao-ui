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
