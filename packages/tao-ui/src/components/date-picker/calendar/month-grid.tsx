import type { Dayjs } from 'dayjs';
import type { CSSProperties, ReactNode } from 'react';
import { useTaoConfig } from '../../../provider/tao-provider';
import { getMonths } from './use-calendar';

interface MonthGridProps {
  viewDate: Dayjs;
  value?: Dayjs | null;
  rangeStart?: Dayjs | null;
  rangeEnd?: Dayjs | null;
  committedRange?: [Dayjs | null, Dayjs | null] | null;
  onSelect: (date: Dayjs) => void;
  disabledDate?: (date: Dayjs) => boolean;
  minDate?: Dayjs;
  maxDate?: Dayjs;
  className?: string;
  style?: CSSProperties;
  cellClassName?: string;
  cellStyle?: CSSProperties;
  /** Month labels; defaults to the provider locale. */
  monthLabels?: readonly string[];
  /** Replaces the month label and drops the picker month-cell styling hook. */
  renderCell?: (date: Dayjs) => ReactNode;
}

export function MonthGrid({
  viewDate,
  value,
  rangeStart,
  rangeEnd,
  committedRange,
  onSelect,
  disabledDate,
  minDate,
  maxDate,
  className,
  style,
  cellClassName,
  cellStyle,
  monthLabels,
  renderCell,
}: MonthGridProps) {
  const { locale } = useTaoConfig();
  const months = getMonths(viewDate.year());
  const accessibleSelection =
    committedRange === undefined
      ? [value, rangeStart, rangeEnd]
      : (committedRange ?? []);

  return (
    <div data-tao-month-grid="" className={className} style={style}>
      {months.map((m, i) => {
        const isSelected = [value, rangeStart, rangeEnd].some((date) =>
          date?.isSame(m, 'month'),
        );
        const inRange =
          rangeStart &&
          rangeEnd &&
          m.isAfter(rangeStart, 'month') &&
          m.isBefore(rangeEnd, 'month');
        const disabled =
          disabledDate?.(m) ||
          (minDate != null && m.isBefore(minDate, 'month')) ||
          (maxDate != null && m.isAfter(maxDate, 'month'));
        return (
          <button
            key={m.format('YYYY-MM')}
            type="button"
            data-tao-month-cell={renderCell ? undefined : ''}
            data-tao-calendar-custom-cell={renderCell ? '' : undefined}
            data-tao-calendar-date={m.format('YYYY-MM')}
            className={cellClassName}
            style={cellStyle}
            data-tao-in-range={inRange || undefined}
            data-tao-selected={isSelected || undefined}
            aria-pressed={accessibleSelection.some((date) =>
              date?.isSame(m, 'month'),
            )}
            data-tao-disabled={disabled || undefined}
            disabled={disabled}
            onClick={() => onSelect(m)}
          >
            {renderCell ? renderCell(m) : (monthLabels ?? locale.months)[i]}
          </button>
        );
      })}
    </div>
  );
}
