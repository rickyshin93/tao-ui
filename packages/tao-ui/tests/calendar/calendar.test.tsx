import { expect, rstest, test } from '@rstest/core';
import { fireEvent, render, screen } from '@testing-library/react';
import dayjs from 'dayjs';
import { createRef } from 'react';
import {
  Calendar,
  type CalendarRef,
} from '../../src/components/calendar/calendar';
import { TaoProvider, zhCN } from '../../src/provider/tao-provider';

test('a disabled provider disables Calendar dates as well as its header', () => {
  const values: string[] = [];
  const { container } = render(
    <TaoProvider disabled>
      <Calendar
        defaultValue={dayjs('2026-11-04')}
        onChange={(value) => values.push(value.format('YYYY-MM-DD'))}
      />
    </TaoProvider>,
  );
  fireEvent.click(
    container.querySelector('[data-tao-calendar-date="2026-11-05"]')!,
  );
  expect(values).toEqual([]);
  expect(
    container.querySelector('[data-tao-calendar-date="2026-11-04"]'),
  ).toHaveAttribute('data-tao-selected');
});

test('a custom header is constrained to the same valid range as the default header', () => {
  const dates: string[] = [];
  const sources: string[] = [];
  render(
    <Calendar
      defaultValue={dayjs('2026-11-04')}
      validRange={[dayjs('2026-11-01'), dayjs('2026-12-20')]}
      onChange={(value) => dates.push(value.format('YYYY-MM-DD'))}
      onSelect={(_, info) => sources.push(info.source)}
      headerRender={({ onChange }) => (
        <button type="button" onClick={() => onChange(dayjs('2027-01-01'))}>
          Next period
        </button>
      )}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Next period' }));
  expect(dates).toEqual(['2026-12-20']);
  expect(sources).toEqual(['customize']);
});

test('date selection reports its source and controlled state follows the parent', () => {
  const values: string[] = [];
  const sources: string[] = [];
  const { container, rerender } = render(
    <Calendar
      value={dayjs('2026-11-04')}
      onChange={(value) => values.push(value.format('YYYY-MM-DD'))}
      onSelect={(_, info) => sources.push(info.source)}
    />,
  );
  fireEvent.click(
    container.querySelector('[data-tao-calendar-date="2026-11-05"]')!,
  );
  expect(values).toEqual(['2026-11-05']);
  expect(sources).toEqual(['date']);
  expect(
    container.querySelector('[data-tao-calendar-date="2026-11-04"]'),
  ).toHaveAttribute('data-tao-selected');
  rerender(<Calendar value={dayjs('2026-11-05')} />);
  expect(
    container.querySelector('[data-tao-calendar-date="2026-11-05"]'),
  ).toHaveAttribute('data-tao-selected');
});

test('mode and header navigation preserve callback sources and obey the valid range', async () => {
  const sources: string[] = [];
  const panels: string[] = [];
  render(
    <Calendar
      defaultValue={dayjs('2026-11-04')}
      validRange={[dayjs('2026-03-01'), dayjs('2027-08-31')]}
      onSelect={(_, info) => sources.push(info.source)}
      onPanelChange={(date, mode) =>
        panels.push(`${date.format('YYYY-MM')}:${mode}`)
      }
    />,
  );
  const month = screen.getByRole('combobox', { name: 'Month' });
  expect(month).toHaveAttribute('data-tao-select');
  fireEvent.keyDown(month, { key: 'ArrowDown' });
  fireEvent.click(await screen.findByRole('option', { name: 'Oct' }));
  expect(sources).toEqual(['month']);
  expect(panels).toEqual(['2026-10:month']);
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Year' }), {
    key: 'ArrowDown',
  });
  expect(await screen.findAllByRole('option')).toHaveLength(2);
  fireEvent.click(screen.getByRole('option', { name: '2027' }));
  expect(sources).toEqual(['month', 'year']);
  expect(panels).toEqual(['2026-10:month', '2027-08:month']);
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Month' }), {
    key: 'ArrowDown',
  });
  expect(await screen.findAllByRole('option')).toHaveLength(8);
  expect(screen.queryByRole('option', { name: 'Sep' })).toBeNull();
  fireEvent.click(screen.getByRole('option', { name: 'Jul' }));
  fireEvent.click(screen.getByRole('radio', { name: 'Year' }));
  expect(panels).toEqual([
    '2026-10:month',
    '2027-08:month',
    '2027-07:month',
    '2027-07:year',
  ]);
  expect(screen.queryByRole('combobox', { name: 'Month' })).toBeNull();
});

test('disabled dates cannot select; custom cells and semantic parts render', () => {
  const values: string[] = [];
  const { container } = render(
    <Calendar
      defaultValue={dayjs('2026-11-04')}
      disabledDate={(date) => date.date() === 5}
      onSelect={(date) => values.push(date.format('YYYY-MM-DD'))}
      cellRender={(date) => (date.date() === 6 ? 'Deployment' : null)}
      classNames={{ itemContent: 'event-slot' }}
      styles={{ header: { padding: 7 } }}
    />,
  );
  fireEvent.click(
    container.querySelector('[data-tao-calendar-date="2026-11-05"]')!,
  );
  expect(values).toEqual([]);
  expect(screen.getAllByText('Deployment')[0].className).toBe('event-slot');
  expect(container.querySelector('[data-tao-calendar-toolbar]')).toHaveStyle({
    padding: '7px',
  });
});

test.each(['month', 'year'] as const)(
  'month selection in %s view keeps the date inside a partial last month',
  async (mode) => {
    const values: string[] = [];
    render(
      <Calendar
        mode={mode}
        defaultValue={dayjs('2026-01-30')}
        validRange={[dayjs('2026-01-20'), dayjs('2026-02-15')]}
        onChange={(date) => values.push(date.format('YYYY-MM-DD'))}
      />,
    );
    if (mode === 'month') {
      fireEvent.keyDown(screen.getByRole('combobox', { name: 'Month' }), {
        key: 'ArrowDown',
      });
      fireEvent.click(await screen.findByRole('option', { name: 'Feb' }));
    } else {
      fireEvent.click(screen.getByText('Feb'));
    }
    expect(values).toEqual(['2026-02-15']);
  },
);

test.each(['month', 'year'] as const)(
  'month navigation in %s view never emits a disabled day',
  async (mode) => {
    const changes: string[] = [];
    render(
      <Calendar
        mode={mode}
        defaultValue={dayjs('2026-01-15')}
        validRange={[dayjs('2026-01-01'), dayjs('2026-02-15')]}
        disabledDate={(date) => date.day() === 0 || date.day() === 6}
        onSelect={(date, info) =>
          changes.push(`${date.format('YYYY-MM-DD')}:${info.source}`)
        }
      />,
    );
    if (mode === 'month') {
      fireEvent.keyDown(screen.getByRole('combobox', { name: 'Month' }), {
        key: 'ArrowDown',
      });
      fireEvent.click(await screen.findByRole('option', { name: 'Feb' }));
    } else {
      fireEvent.click(screen.getByText('Feb'));
    }
    expect(changes).toEqual(['2026-02-13:month']);
  },
);

test('the month dropdown disables empty months and year navigation can leave an unavailable month', async () => {
  const changes: string[] = [];
  render(
    <Calendar
      defaultValue={dayjs('2026-01-31')}
      validRange={[dayjs('2026-01-01'), dayjs('2027-12-31')]}
      disabledDate={(date) =>
        date.format('YYYY-MM') === '2026-02' ||
        date.format('YYYY-MM') === '2027-01'
      }
      onSelect={(date, info) =>
        changes.push(`${date.format('YYYY-MM-DD')}:${info.source}`)
      }
    />,
  );
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Month' }), {
    key: 'ArrowDown',
  });
  expect(await screen.findByRole('option', { name: 'Feb' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  fireEvent.click(screen.getByRole('option', { name: 'Mar' }));
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Month' }), {
    key: 'ArrowDown',
  });
  fireEvent.click(await screen.findByRole('option', { name: 'Jan' }));
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Year' }), {
    key: 'ArrowDown',
  });
  fireEvent.click(await screen.findByRole('option', { name: '2027' }));
  expect(changes.at(-1)).toBe('2027-02-01:year');
});

test('Segmented mode switching supports keyboard input and controlled mode', () => {
  const panels: string[] = [];
  const { rerender } = render(
    <Calendar
      value={dayjs('2026-11-04')}
      mode="month"
      onPanelChange={(_, mode) => panels.push(mode)}
    />,
  );
  expect(
    screen.getByRole('radiogroup', { name: 'Calendar view' }),
  ).toHaveAttribute('data-tao-segmented');
  fireEvent.keyDown(screen.getByRole('radio', { name: 'Month' }), {
    key: 'ArrowRight',
  });
  expect(panels).toEqual(['year']);
  expect(screen.getByRole('radio', { name: 'Month' })).toBeChecked();
  expect(screen.getByRole('combobox', { name: 'Month' })).toBeTruthy();
  rerender(<Calendar value={dayjs('2026-11-04')} mode="year" />);
  expect(screen.getByRole('radio', { name: 'Year' })).toBeChecked();
  expect(screen.queryByRole('combobox', { name: 'Month' })).toBeNull();
});

test('custom header sends customize events, ref exposes root, and full rendering replaces content', () => {
  const sources: string[] = [];
  const ref = createRef<CalendarRef>();
  render(
    <Calendar
      ref={ref}
      defaultValue={dayjs('2026-11-04')}
      fullscreen={false}
      headerRender={({ value, onChange }) => (
        <button type="button" onClick={() => onChange(value.add(1, 'day'))}>
          Advance
        </button>
      )}
      onSelect={(_, info) => sources.push(info.source)}
      fullCellRender={(date) => <span>Day {date.date()}</span>}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Advance' }));
  expect(sources).toEqual(['customize']);
  expect(ref.current?.nativeElement).toHaveAttribute(
    'data-fullscreen',
    'false',
  );
  expect(screen.getAllByText('Day 5').length).toBeGreaterThan(0);
});

test('custom headers cannot select a disabled date', () => {
  const initial = dayjs('2026-11-04');
  const disabled = initial.add(1, 'day');
  const onSelect = rstest.fn();
  const onChange = rstest.fn();
  render(
    <Calendar
      defaultValue={initial}
      disabledDate={(date) => date.isSame(disabled, 'day')}
      onSelect={onSelect}
      onChange={onChange}
      headerRender={({ onChange: select }) => (
        <button type="button" onClick={() => select(disabled)}>
          Advance
        </button>
      )}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Advance' }));
  expect(onSelect).not.toHaveBeenCalled();
  expect(onChange).not.toHaveBeenCalled();
});

test('year view keeps a month selectable when only its first and last days are disabled', () => {
  const values: string[] = [];
  // February 2026 starts on a Sunday and ends on a Saturday.
  const { container } = render(
    <Calendar
      mode="year"
      defaultValue={dayjs('2026-06-10')}
      disabledDate={(date) => date.day() === 0 || date.day() === 6}
      onChange={(date) => values.push(date.format('YYYY-MM'))}
    />,
  );
  const february = container.querySelector(
    '[data-tao-calendar-date="2026-02"]',
  )!;
  expect(february).not.toBeDisabled();
  fireEvent.click(february);
  expect(values).toEqual(['2026-02']);
});

test('showWeek adds a localized week-number column', () => {
  const { container } = render(
    <Calendar value={dayjs('2026-11-04')} showWeek fullscreen={false} />,
  );
  expect(container.querySelector('thead th')).toHaveTextContent('Week');
  expect(screen.getByText('45')).toBeTruthy();
});

test('provider locale drives weekday order, month names and year labels', () => {
  const { container } = render(
    <TaoProvider locale={zhCN}>
      <Calendar value={dayjs('2026-11-04')} />
    </TaoProvider>,
  );
  expect(container.querySelector('thead th')).toHaveTextContent('一');
  expect(screen.getByRole('combobox', { name: '月' })).toHaveTextContent(
    '11月',
  );
  expect(screen.getByRole('combobox', { name: '年' })).toHaveTextContent(
    '2026年',
  );
});

test('year view renders month cells with legacy month renderers', () => {
  const values: string[] = [];
  render(
    <Calendar
      mode="year"
      defaultValue={dayjs('2026-11-04')}
      monthCellRender={(date) => (date.month() === 2 ? 'Quarter close' : null)}
      onSelect={(date, info) =>
        values.push(`${date.format('YYYY-MM')}:${info.source}`)
      }
    />,
  );
  expect(screen.getByText('Quarter close')).toBeTruthy();
  fireEvent.click(screen.getByText('Mar'));
  expect(values).toEqual(['2026-03:month']);
});

test('valid range blocks out-of-range dates and today is marked', () => {
  const change = rstest.fn();
  const today = dayjs();
  const { container } = render(
    <Calendar
      defaultValue={today}
      validRange={[today, today.add(1, 'day')]}
      onChange={change}
    />,
  );
  fireEvent.click(
    container.querySelector(
      `[data-tao-calendar-date="${today.subtract(1, 'day').format('YYYY-MM-DD')}"]`,
    )!,
  );
  expect(change).not.toHaveBeenCalled();
  expect(
    container.querySelectorAll('[data-tao-calendar-item][data-today]'),
  ).toHaveLength(1);
});

test('legacy date renderers and semantic body, content and item parts render', () => {
  const { container, rerender } = render(
    <Calendar
      value={dayjs('2026-11-04')}
      dateCellRender={(date) => (date.date() === 9 ? 'Standup' : null)}
      classNames={{
        body: 'cal-body',
        content: 'cal-content',
        item: 'cal-item',
      }}
      styles={{ item: { color: 'red' } }}
    />,
  );
  expect(screen.getAllByText('Standup').length).toBeGreaterThan(0);
  expect(container.querySelector('.cal-body')).toBeTruthy();
  expect(container.querySelector('.cal-content')).toBeTruthy();
  expect(container.querySelectorAll('.cal-item')).toHaveLength(42);
  expect(container.querySelector('.cal-item')).toHaveStyle({ color: 'red' });
  rerender(
    <Calendar
      value={dayjs('2026-11-04')}
      dateFullCellRender={(date) => <b>D{date.date()}</b>}
    />,
  );
  expect(screen.getAllByText('D4').length).toBeGreaterThan(0);
});

test('fullCellRender receives the cell type and today', () => {
  const types = new Set<string>();
  render(
    <Calendar
      mode="year"
      value={dayjs('2026-11-04')}
      fullCellRender={(date, info) => {
        types.add(info.type);
        expect(info.today.isSame(dayjs(), 'day')).toBe(true);
        return <i>M{date.month()}</i>;
      }}
    />,
  );
  expect(types).toEqual(new Set(['month']));
  expect(screen.getByText('M10')).toBeTruthy();
});
