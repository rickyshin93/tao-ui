// biome-ignore-all lint/a11y/noNoninteractiveElementToInteractiveRole: the calendar uses a table-shaped grid with interactive date buttons in cells.
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTaoConfig } from '../../../provider/tao-provider';
import { getCalendarWeeks } from './use-calendar';

interface CalendarGridProps {
  viewDate: Dayjs;
  value?: Dayjs | null;
  /** Range mode: start of the displayed range */
  rangeStart?: Dayjs | null;
  /** Range mode: end of the displayed range */
  rangeEnd?: Dayjs | null;
  /** Committed selection when the displayed range is still being edited. */
  committedRange?: [Dayjs | null, Dayjs | null] | null;
  /** Range mode: date currently being hovered */
  hoverDate?: Dayjs | null;
  onSelect: (date: Dayjs) => void;
  onViewDateChange?: (date: Dayjs) => void;
  onHover?: (date: Dayjs | null) => void;
  disabledDate?: (date: Dayjs) => boolean;
  minDate?: Dayjs;
  maxDate?: Dayjs;
  className?: string;
  style?: CSSProperties;
  cellClassName?: string;
  cellStyle?: CSSProperties;
  /** Monday-first weekday labels; defaults to the provider locale. */
  weekdays?: readonly string[];
  /** First weekday (Sunday = 0); defaults to the provider locale. */
  weekStartsOn?: number;
  /** Adds a leading week-number column rendered from each row's first day. */
  weekColumn?: { label: ReactNode; render: (firstDay: Dayjs) => ReactNode };
  /**
   * Replaces the day number. Custom cells drop the picker cell styling hook
   * (`data-tao-calendar-cell-button`) so the host styles them.
   */
  renderCell?: (date: Dayjs) => ReactNode;
}

export function CalendarGrid({
  viewDate,
  value,
  rangeStart,
  rangeEnd,
  committedRange,
  hoverDate,
  onSelect,
  onViewDateChange,
  onHover,
  disabledDate,
  minDate,
  maxDate,
  className,
  style,
  cellClassName,
  cellStyle,
  weekdays: weekdayLabels,
  weekStartsOn: weekStartsOnProp,
  weekColumn,
  renderCell,
}: CalendarGridProps) {
  const { locale } = useTaoConfig();
  const weekStartsOn = weekStartsOnProp ?? locale.weekStartsOn ?? 1;
  const weekdayOffset = (weekStartsOn + 6) % 7;
  const mondayFirst = weekdayLabels ?? locale.weekdays;
  const weekdays = [
    ...mondayFirst.slice(weekdayOffset),
    ...mondayFirst.slice(0, weekdayOffset),
  ];
  const buttonRefs = useRef(new Map<string, HTMLButtonElement>());
  const weeks = useMemo(
    () =>
      getCalendarWeeks(viewDate, weekStartsOn).map((week) =>
        week.map((date) => {
          const key = date.format('YYYY-MM-DD');
          // Dayjs boundaries preserve local days across daylight-saving changes.
          const start = date.startOf('day').valueOf();
          const end = date.endOf('day').valueOf();
          return {
            date,
            key,
            start,
            end,
            contains: (other: Dayjs) =>
              start <= other.valueOf() && other.valueOf() <= end,
            ref: (element: HTMLButtonElement | null) => {
              if (element) buttonRefs.current.set(key, element);
              else buttonRefs.current.delete(key);
            },
          };
        }),
      ),
    [viewDate, weekStartsOn],
  );
  const today = dayjs();
  const currentMonth = viewDate.month();
  const isRangeMode = rangeStart !== undefined; // distinguish from single picker
  const [selectedStart, selectedEnd] =
    committedRange === undefined
      ? [rangeStart, rangeEnd]
      : (committedRange ?? []);
  const selectedEndpoint = selectedStart ?? selectedEnd;

  const isDisabled = (date: Dayjs): boolean => {
    if (disabledDate?.(date)) return true;
    if (minDate && date.isBefore(minDate, 'day')) return true;
    if (maxDate && date.isAfter(maxDate, 'day')) return true;
    return false;
  };
  const dates = useMemo(() => weeks.flat(), [weeks]);
  const disabledDays = new Set<Dayjs>();
  for (const { date } of dates) {
    if (isDisabled(date)) disabledDays.add(date);
  }
  const enabledDay = (candidate: Dayjs) =>
    dates.find(
      (cell) => cell.contains(candidate) && !disabledDays.has(cell.date),
    )?.date;
  const preferredFocus =
    (value && enabledDay(value)) ??
    (rangeStart && enabledDay(rangeStart)) ??
    enabledDay(today) ??
    dates.find(
      ({ date }) => date.month() === currentMonth && !disabledDays.has(date),
    )?.date ??
    dates.find(({ date }) => !disabledDays.has(date))?.date ??
    viewDate;
  const [focusedDate, setFocusedDate] = useState(preferredFocus);
  const focusedDateRef = useRef(focusedDate);
  const shouldRestoreFocus = useRef(false);
  const tabStop = enabledDay(focusedDateRef.current) ?? preferredFocus;

  useEffect(() => {
    if (!tabStop.isSame(focusedDateRef.current, 'day')) {
      focusedDateRef.current = tabStop;
      setFocusedDate(tabStop);
    }
  }, [tabStop]);

  useEffect(() => {
    if (!shouldRestoreFocus.current) return;
    shouldRestoreFocus.current = false;
    buttonRefs.current.get(focusedDate.format('YYYY-MM-DD'))?.focus();
  }, [focusedDate]);

  const moveFocus = (nextDate: Dayjs) => {
    let next = nextDate;
    const direction = next.isBefore(focusedDateRef.current, 'day') ? -1 : 1;
    // A disabledDate predicate may reject every date in this direction.
    const searchEnd = nextDate.add(direction, 'month');
    while (isDisabled(next)) {
      if (next.isSame(searchEnd, 'day')) return;
      next = next.add(direction, 'day');
      if (minDate && next.isBefore(minDate, 'day')) return;
      if (maxDate && next.isAfter(maxDate, 'day')) return;
    }
    const nextButton = buttonRefs.current.get(next.format('YYYY-MM-DD'));
    if (nextButton && (!onViewDateChange || next.isSame(viewDate, 'month'))) {
      const currentButton = buttonRefs.current.get(
        focusedDateRef.current.format('YYYY-MM-DD'),
      );
      if (currentButton) currentButton.tabIndex = -1;
      nextButton.tabIndex = 0;
      focusedDateRef.current = next;
      nextButton.focus();
      return;
    }
    focusedDateRef.current = next;
    shouldRestoreFocus.current = true;
    setFocusedDate(next);
    if (!next.isSame(viewDate, 'month')) {
      onViewDateChange?.(next.startOf('month'));
    }
  };

  const handleKeyDown = (event: KeyboardEvent, date: Dayjs) => {
    let next: Dayjs | undefined;
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    if (event.key === 'ArrowLeft') next = date.add(rtl ? 1 : -1, 'day');
    else if (event.key === 'ArrowRight') next = date.add(rtl ? -1 : 1, 'day');
    else if (event.key === 'ArrowUp') next = date.subtract(7, 'day');
    else if (event.key === 'ArrowDown') next = date.add(7, 'day');
    else if (event.key === 'Home')
      next = date.subtract((date.day() - weekStartsOn + 7) % 7, 'day');
    else if (event.key === 'End')
      next = date.add(6 - ((date.day() - weekStartsOn + 7) % 7), 'day');
    else if (event.key === 'PageUp') next = date.subtract(1, 'month');
    else if (event.key === 'PageDown') next = date.add(1, 'month');
    if (!next) return;
    event.preventDefault();
    event.stopPropagation();
    moveFocus(next);
  };

  // Compute effective range (confirmed or hover preview)
  const getEffectiveRange = (): [Dayjs, Dayjs] | null => {
    if (!isRangeMode) return null;
    // A lone endpoint (e.g. a just-picked start) still marks its own cell.
    const s = rangeStart ?? rangeEnd;
    const e = rangeEnd ?? hoverDate ?? s;
    if (!s || !e) return null;
    return s.isBefore(e, 'day') ? [s, e] : [e, s];
  };

  const effectiveRange = getEffectiveRange();

  return (
    <table
      data-tao-calendar-grid=""
      role="grid"
      aria-label={locale.calendarTitle(viewDate.month(), viewDate.year())}
      aria-multiselectable={isRangeMode || undefined}
      className={className}
      style={style}
    >
      <thead>
        <tr>
          {weekColumn && <th data-tao-calendar-week="">{weekColumn.label}</th>}
          {weekdays.map((d) => (
            <th key={d} data-tao-calendar-weekday="">
              {d}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week) => (
          <tr key={week[0].key}>
            {weekColumn && (
              <td data-tao-calendar-week="">
                {weekColumn.render(week[0].date)}
              </td>
            )}
            {week.map(({ date, key, start, end, contains, ref }) => {
              const isOtherMonth = date.month() !== currentMonth;
              const disabled = disabledDays.has(date);
              const isSelected = !isRangeMode && value && contains(value);
              const isToday = contains(today);
              // Range states only apply to current month cells
              const range = !isOtherMonth && effectiveRange;
              const inRange =
                range && start > range[0].valueOf() && end < range[1].valueOf();
              const rStart = range && contains(range[0]);
              const rEnd = range && contains(range[1]);

              return (
                // biome-ignore lint/a11y/useFocusableInteractive: each gridcell contains the focusable date button, which owns roving keyboard navigation.
                <td
                  role="gridcell"
                  key={key}
                  data-tao-calendar-cell=""
                  aria-selected={
                    isRangeMode
                      ? !isOtherMonth &&
                        (selectedStart && selectedEnd
                          ? end >= selectedStart.valueOf() &&
                            start <= selectedEnd.valueOf()
                          : !!committedRange &&
                            !!selectedEndpoint?.isSame(date, 'day'))
                      : !!isSelected
                  }
                >
                  <button
                    ref={ref}
                    type="button"
                    className={cellClassName}
                    style={cellStyle}
                    data-tao-calendar-cell-button={renderCell ? undefined : ''}
                    data-tao-calendar-custom-cell={renderCell ? '' : undefined}
                    data-tao-calendar-date={key}
                    data-tao-selected={isSelected || undefined}
                    data-tao-today={isToday || undefined}
                    data-tao-other-month={isOtherMonth || undefined}
                    data-tao-disabled={disabled || undefined}
                    data-tao-in-range={inRange || undefined}
                    data-tao-range-start={rStart || undefined}
                    data-tao-range-end={rEnd || undefined}
                    disabled={disabled}
                    tabIndex={!disabled && contains(tabStop) ? 0 : -1}
                    onFocus={(event) => {
                      const previous = buttonRefs.current.get(
                        focusedDateRef.current.format('YYYY-MM-DD'),
                      );
                      if (previous) previous.tabIndex = -1;
                      event.currentTarget.tabIndex = 0;
                      focusedDateRef.current = date;
                    }}
                    onKeyDown={(event) => handleKeyDown(event, date)}
                    onClick={() => onSelect(date)}
                    onMouseEnter={() => onHover?.(date)}
                    onMouseLeave={() => onHover?.(null)}
                    aria-label={key}
                    aria-current={isToday ? 'date' : undefined}
                  >
                    {renderCell ? (
                      renderCell(date)
                    ) : (
                      <span data-tao-calendar-cell-inner="">{date.date()}</span>
                    )}
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
