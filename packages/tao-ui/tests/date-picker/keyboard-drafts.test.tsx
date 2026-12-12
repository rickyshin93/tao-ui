import { expect, rs, test } from '@rstest/core';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import dayjs from 'dayjs';
import { DatePicker } from '../../src/components/date-picker/date-picker';
import { RangePicker } from '../../src/components/date-picker/range-picker';

const start = dayjs('2026-06-10');
const end = dayjs('2026-06-25');

test.each(['date', 'month', 'year'] as const)(
  'ArrowDown targets the typed %s instead of the old selection',
  (picker) => {
    const change = rs.fn();
    render(
      <DatePicker
        picker={picker}
        defaultValue={start}
        open
        mobile={false}
        onChange={change}
      />,
    );
    const input = screen.getByRole('combobox');
    act(() => input.focus());
    const text = { date: '2026-06-19', month: '2026-09', year: '2028' }[picker];
    fireEvent.change(input, { target: { value: text } });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(document.activeElement?.getAttribute('data-tao-calendar-date')).toBe(
      text,
    );
    expect(change).not.toHaveBeenCalled();
  },
);

test('opening from a closed input keeps a typed date in another year visible', async () => {
  render(<DatePicker defaultValue={start} mobile={false} />);
  const input = screen.getByRole('combobox');
  act(() => input.focus());
  fireEvent.change(input, { target: { value: '2029-03-16' } });
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  await waitFor(() =>
    expect(document.activeElement?.getAttribute('data-tao-calendar-date')).toBe(
      '2029-03-16',
    ),
  );
});

test.each(['month', 'year'] as const)(
  'keyboard entry into an empty %s picker focuses a selectable cell',
  (picker) => {
    render(<DatePicker picker={picker} open mobile={false} />);
    const input = screen.getByRole('combobox');
    act(() => input.focus());
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(document.activeElement).toHaveAttribute('data-tao-calendar-date');
  },
);

test.each(['single', 'start', 'end'] as const)(
  'disabling %s drops its uncommitted text',
  (kind) => {
    const example = (disabled: boolean) =>
      kind === 'single' ? (
        <DatePicker defaultValue={start} disabled={disabled} mobile={false} />
      ) : (
        <RangePicker
          defaultValue={[start, end]}
          disabled={[kind === 'start' && disabled, kind === 'end' && disabled]}
          mobile={false}
        />
      );
    const view = render(example(false));
    const input = screen.getAllByRole('combobox')[kind === 'end' ? 1 : 0];
    fireEvent.change(input, { target: { value: '2026-06-19' } });
    view.rerender(example(true));
    expect(input).toHaveValue(kind === 'end' ? '2026-06-25' : '2026-06-10');
    view.rerender(example(false));
    expect(input).toHaveValue(kind === 'end' ? '2026-06-25' : '2026-06-10');
  },
);

test.each(['single', 'start', 'end'] as const)(
  'an external value change moves the open calendar to the new %s date',
  (kind) => {
    const example = (date: dayjs.Dayjs) =>
      kind === 'single' ? (
        <DatePicker open value={date} mobile={false} />
      ) : (
        <RangePicker
          open
          value={kind === 'start' ? [date, null] : [null, date]}
          mobile={false}
        />
      );
    const view = render(example(start));
    view.rerender(example(dayjs('2029-08-21')));
    expect(
      document.querySelector(
        '[data-tao-calendar-date="2029-08-21"]:not([data-tao-other-month])',
      ),
    ).not.toBeNull();
  },
);

test('a controlled date change preserves manual navigation for the current session', () => {
  const example = (value: dayjs.Dayjs, open = true) => (
    <DatePicker mobile={false} open={open} value={value} />
  );
  const next = dayjs('2029-01-15');
  const view = render(example(start));
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  view.rerender(example(next));
  expect(
    screen.getByRole('button', { name: '2026-07-15' }),
  ).toBeInTheDocument();
  view.rerender(example(next, false));
  view.rerender(example(next));
  expect(
    screen.getByRole('button', { name: '2029-01-15' }),
  ).toBeInTheDocument();
});
