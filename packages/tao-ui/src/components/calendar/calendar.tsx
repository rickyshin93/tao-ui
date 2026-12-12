import dayjs, { type Dayjs } from 'dayjs';
import localeDataPlugin from 'dayjs/plugin/localeData';
import weekOfYear from 'dayjs/plugin/weekOfYear';
import {
  type CSSProperties,
  forwardRef,
  type ReactNode,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { PickerLocale } from '../../locales/types';
import { useTaoDirection } from '../../provider/tao-context';
import { useTaoConfig } from '../../provider/tao-provider';
import { mergeRefs } from '../../utils/refs';
import {
  cx,
  type SemanticClassNames,
  type SemanticStyles,
} from '../../utils/semantic';
import { CalendarGrid } from '../date-picker/calendar/calendar-grid';
import { MonthGrid } from '../date-picker/calendar/month-grid';
import { toDayjsLocale } from '../date-picker/date-localization';
import { Segmented } from '../segmented/segmented';
import { Select } from '../select/select';
import './calendar.css';

dayjs.extend(localeDataPlugin);
dayjs.extend(weekOfYear);

export type CalendarMode = 'year' | 'month';
export type CalendarSemanticPart =
  | 'root'
  | 'header'
  | 'body'
  | 'content'
  | 'item'
  | 'itemContent';
export interface CalendarSelectInfo {
  source: 'year' | 'month' | 'date' | 'customize';
}
export type HeaderRender<DateType> = (config: {
  value: DateType;
  type: CalendarMode;
  onChange: (date: DateType) => void;
  onTypeChange: (type: CalendarMode) => void;
}) => ReactNode;
export interface CalendarCellRenderInfo<DateType = Dayjs> {
  /** The default cell content. */
  originNode: ReactNode;
  today: DateType;
  type: 'date' | 'month';
}
type SemanticValue<Value, Props> = Value | ((info: { props: Props }) => Value);
export interface CalendarProps<DateType = Dayjs> {
  direction?: 'ltr' | 'rtl';
  /** @deprecated No longer has an effect. */
  prefixCls?: string;
  className?: string;
  rootClassName?: string;
  style?: CSSProperties;
  classNames?: SemanticValue<
    SemanticClassNames<CalendarSemanticPart>,
    CalendarProps<DateType>
  >;
  styles?: SemanticValue<
    SemanticStyles<CalendarSemanticPart>,
    CalendarProps<DateType>
  >;
  locale?: {
    lang: PickerLocale;
    timePickerLocale?: { placeholder?: string };
  };
  validRange?: [DateType, DateType];
  disabledDate?: (date: DateType) => boolean;
  dateFullCellRender?: (date: DateType) => ReactNode;
  dateCellRender?: (date: DateType) => ReactNode;
  monthFullCellRender?: (date: DateType) => ReactNode;
  monthCellRender?: (date: DateType) => ReactNode;
  cellRender?: (
    date: DateType,
    info: CalendarCellRenderInfo<DateType>,
  ) => ReactNode;
  fullCellRender?: (
    date: DateType,
    info: CalendarCellRenderInfo<DateType>,
  ) => ReactNode;
  headerRender?: HeaderRender<DateType>;
  value?: DateType;
  defaultValue?: DateType;
  mode?: CalendarMode;
  fullscreen?: boolean;
  showWeek?: boolean;
  onChange?: (date: DateType) => void;
  onPanelChange?: (date: DateType, mode: CalendarMode) => void;
  onSelect?: (date: DateType, info: CalendarSelectInfo) => void;
}
export interface CalendarRef {
  nativeElement: HTMLDivElement;
}

export const Calendar = forwardRef<CalendarRef, CalendarProps>((props, ref) => {
  const config = useTaoConfig();
  const root = useRef<HTMLDivElement>(null);
  const [direction, directionRef] = useTaoDirection(props.direction);
  const mergedRootRef = useMemo(
    () => mergeRefs(root, directionRef),
    [directionRef],
  );
  useImperativeHandle(ref, () => ({
    get nativeElement() {
      return root.current as HTMLDivElement;
    },
  }));
  const [innerValue, setValue] = useState(() => props.defaultValue ?? dayjs());
  const [innerMode, setMode] = useState<CalendarMode>('month');
  const value = props.value ?? innerValue;
  const mode = props.mode ?? innerMode;
  const { fullscreen = true, validRange } = props;
  const names =
    typeof props.classNames === 'function'
      ? props.classNames({ props })
      : props.classNames;
  const styles =
    typeof props.styles === 'function' ? props.styles({ props }) : props.styles;
  const lang: PickerLocale = {
    ...config.locale.pickerLocale,
    ...props.locale?.lang,
  };
  // Weekday and month names come from the Day.js locale; a component locale
  // id also switches the first weekday to that locale's convention.
  const componentLocale = props.locale?.lang.locale;
  const dayjsLocale = componentLocale
    ? toDayjsLocale(componentLocale)
    : config.locale.dayjsLocale;
  const localeData = (
    dayjsLocale ? dayjs().locale(dayjsLocale) : dayjs()
  ).localeData();
  const weekStartsOn = componentLocale
    ? localeData.firstDayOfWeek()
    : (config.locale.weekStartsOn ?? localeData.firstDayOfWeek());
  const sundayFirst = lang.shortWeekDays ?? localeData.weekdaysMin();
  const weekdays = [...sundayFirst.slice(1), sundayFirst[0]];
  const calendarYear =
    props.locale?.lang.year ?? config.locale.messages.calendarYear;
  const calendarMonth =
    props.locale?.lang.month ?? config.locale.messages.calendarMonth;
  const { calendarView } = config.locale.messages;
  const months = lang.shortMonths ?? localeData.monthsShort();
  const disabled = (date: Dayjs) =>
    config.disabled ||
    !!(
      validRange &&
      (date.isBefore(validRange[0], 'day') ||
        date.isAfter(validRange[1], 'day'))
    ) ||
    !!props.disabledDate?.(date);
  const availableDate = (date: Dayjs, period: 'month' | 'year') => {
    if (config.disabled) return;
    if (!disabled(date)) return date;
    const first = date.startOf(period);
    const last = date.endOf(period);
    let next = date.add(1, 'day');
    let previous = date.subtract(1, 'day');
    while (next <= last || previous >= first) {
      if (next <= last && !disabled(next)) return next;
      if (previous >= first && !disabled(previous)) return previous;
      next = next.add(1, 'day');
      previous = previous.subtract(1, 'day');
    }
  };
  const monthDisabled = (date: Dayjs) => !availableDate(date, 'month');
  const select = (date: Dayjs, source: CalendarSelectInfo['source']) => {
    if (config.disabled) return;
    if (props.value === undefined) setValue(date);
    if (!date.isSame(value, 'day')) {
      if (!date.isSame(value, mode === 'month' ? 'month' : 'year'))
        props.onPanelChange?.(date, mode);
      props.onChange?.(date);
    }
    props.onSelect?.(date, { source });
  };
  const changeMode = (next: CalendarMode) => {
    if (config.disabled) return;
    if (props.mode === undefined) setMode(next);
    props.onPanelChange?.(value, next);
  };
  // Keeps the day of month when moving to a shorter month.
  const withMonth = (year: number, month: number) => {
    const target = value.date(1).year(year).month(month);
    return target.date(Math.min(value.date(), target.daysInMonth()));
  };
  const clamp = (date: Dayjs) =>
    validRange
      ? date.isBefore(validRange[0], 'day')
        ? validRange[0]
        : date.isAfter(validRange[1], 'day')
          ? validRange[1]
          : date
      : date;
  const navigate = (year: number, month: number, source: 'year' | 'month') => {
    const next = availableDate(clamp(withMonth(year, month)), source);
    if (next) select(next, source);
  };
  const firstYear = validRange?.[0].year() ?? value.year() - 10;
  const lastYear = validRange?.[1].year() ?? value.year() + 10;
  const minMonth =
    validRange && value.year() === validRange[0].year()
      ? validRange[0].month()
      : 0;
  const maxMonth =
    validRange && value.year() === validRange[1].year()
      ? validRange[1].month()
      : 11;
  const today = dayjs();
  const renderCell = (date: Dayjs, type: 'date' | 'month') => {
    const originNode = (
      <span data-tao-calendar-value="">
        {type === 'month'
          ? months[date.month()]
          : String(date.date()).padStart(2, '0')}
      </span>
    );
    const info = { originNode, today, type };
    if (props.fullCellRender) return props.fullCellRender(date, info);
    const legacyFull =
      info.type === 'month'
        ? props.monthFullCellRender
        : props.dateFullCellRender;
    if (legacyFull) return legacyFull(date);
    const extra = props.cellRender
      ? props.cellRender(date, info)
      : info.type === 'month'
        ? props.monthCellRender?.(date)
        : props.dateCellRender?.(date);
    return (
      <div
        data-tao-calendar-item=""
        data-today={
          date.isSame(today, info.type === 'month' ? 'month' : 'day') ||
          undefined
        }
      >
        {originNode}
        <div
          data-tao-calendar-events=""
          className={names?.itemContent}
          style={styles?.itemContent}
        >
          {extra}
        </div>
      </div>
    );
  };
  return (
    <div
      ref={mergedRootRef}
      dir={direction}
      data-tao-calendar=""
      data-fullscreen={fullscreen}
      className={cx(names?.root, props.className, props.rootClassName)}
      style={{ ...styles?.root, ...props.style }}
    >
      {props.headerRender ? (
        props.headerRender({
          value,
          type: mode,
          onChange: (date) => {
            const next = clamp(date);
            if (!props.disabledDate?.(next)) select(next, 'customize');
          },
          onTypeChange: changeMode,
        })
      ) : (
        <div
          data-tao-calendar-toolbar=""
          className={names?.header}
          style={styles?.header}
        >
          <Select
            aria-label={calendarYear}
            mobileTitle={calendarYear}
            size="medium"
            style={{ width: 'auto', minWidth: '6em' }}
            value={String(value.year())}
            onChange={(year) => navigate(Number(year), value.month(), 'year')}
            options={Array.from(
              { length: lastYear - firstYear + 1 },
              (_, index) => ({
                value: String(firstYear + index),
                label: (dayjsLocale ? value.locale(dayjsLocale) : value)
                  .year(firstYear + index)
                  .format(lang.yearFormat ?? 'YYYY'),
              }),
            )}
          />
          {mode === 'month' && (
            <Select
              aria-label={calendarMonth}
              mobileTitle={calendarMonth}
              size="medium"
              style={{ width: 'auto', minWidth: '6em' }}
              value={String(value.month())}
              onChange={(month) =>
                navigate(value.year(), Number(month), 'month')
              }
              options={months
                .slice(minMonth, maxMonth + 1)
                .map((month, index) => ({
                  label: month,
                  value: String(index + minMonth),
                  disabled:
                    !!props.disabledDate &&
                    monthDisabled(withMonth(value.year(), index + minMonth)),
                }))}
            />
          )}
          <Segmented<CalendarMode>
            aria-label={calendarView}
            size="medium"
            value={mode}
            onChange={changeMode}
            options={[
              { value: 'month', label: calendarMonth },
              { value: 'year', label: calendarYear },
            ]}
          />
        </div>
      )}
      <div
        data-tao-calendar-body=""
        className={names?.body}
        style={styles?.body}
      >
        {mode === 'year' ? (
          <MonthGrid
            viewDate={value}
            value={value}
            monthLabels={months}
            disabledDate={monthDisabled}
            onSelect={(date) => navigate(date.year(), date.month(), 'month')}
            renderCell={(date) => renderCell(date, 'month')}
            className={names?.content}
            style={styles?.content}
            cellClassName={names?.item}
            cellStyle={styles?.item}
          />
        ) : (
          <CalendarGrid
            viewDate={value}
            value={value}
            weekdays={weekdays}
            weekStartsOn={weekStartsOn}
            weekColumn={
              props.showWeek
                ? {
                    label: lang.week,
                    render: (date) =>
                      (dayjsLocale ? date.locale(dayjsLocale) : date).week(),
                  }
                : undefined
            }
            disabledDate={disabled}
            onSelect={(date) => select(date, 'date')}
            renderCell={(date) => renderCell(date, 'date')}
            className={names?.content}
            style={styles?.content}
            cellClassName={names?.item}
            cellStyle={styles?.item}
          />
        )}
      </div>
    </div>
  );
});
Calendar.displayName = 'Calendar';
