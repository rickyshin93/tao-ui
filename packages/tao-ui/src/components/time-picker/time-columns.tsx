import type { Dayjs } from 'dayjs';
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { centerSelected } from '../date-picker/calendar/time-panel';
import {
  createTimeUnits,
  findValidTime,
  type TimeColumnType,
  type TimeRules,
  type TimeUnit,
} from './time-units';

export interface TimeCellRenderInfo {
  originNode: ReactNode;
  today: Dayjs;
  type: 'time';
  subType: TimeColumnType;
}

export interface TimeColumnsProps {
  /** Current selection; null shows the template without selecting it. */
  value: Dayjs | null;
  /** Base time for columns the user has not chosen yet. */
  template: Dayjs;
  columns: Record<TimeColumnType, boolean>;
  rules: TimeRules;
  labels: Record<TimeColumnType, string>;
  /** BCP 47 locale for option names such as "14 hours". */
  bcp47: string;
  meridiemLabels: [string, string];
  onSelect: (date: Dayjs) => void;
  cellRender?: (
    current: number | string,
    info: TimeCellRenderInfo,
  ) => ReactNode;
  className?: string;
  style?: CSSProperties;
  itemClassName?: string;
  itemStyle?: CSSProperties;
}

interface ColumnOption {
  value: number;
  label: string;
  name: string;
  disabled: boolean;
}

const isAM = (hour: number) => hour < 12;

export function TimeColumns({
  value,
  template,
  columns,
  rules,
  labels,
  bcp47,
  meridiemLabels,
  onSelect,
  cellRender,
  className,
  style,
  itemClassName,
  itemStyle,
}: TimeColumnsProps) {
  const units = createTimeUnits(rules);
  const base = value ?? template;
  const enabled = (list: TimeUnit[], current: number) =>
    list.some((unit) => unit.value === current && !unit.disabled)
      ? current
      : (list.find((unit) => !unit.disabled)?.value ?? current);
  const allHours = units.hours();
  const visibleHours = rules.use12Hours
    ? allHours.filter((unit) => isAM(unit.value) === isAM(base.hour()))
    : allHours;
  const hour = columns.hour ? enabled(visibleHours, base.hour()) : base.hour();
  const minuteUnits = columns.minute ? units.minutes(hour) : [];
  const minute = enabled(minuteUnits, base.minute());
  const secondUnits = columns.second ? units.seconds(hour, minute) : [];
  const second = enabled(secondUnits, base.second());
  const pick = (next: Dayjs) => onSelect(findValidTime(next, units, columns));
  const unitName = (unit: string) => (amount: number) =>
    amount.toLocaleString(bcp47, {
      style: 'unit',
      unit,
      unitDisplay: 'long',
    });
  const toOptions = (list: TimeUnit[], name: (amount: number) => string) =>
    list.map((unit) => ({ ...unit, name: name(unit.value) }));
  const hourOptions = toOptions(visibleHours, unitName('hour'));

  const list: {
    type: TimeColumnType;
    options: ColumnOption[];
    selected: number | null;
    set: (amount: number) => Dayjs;
  }[] = [];
  if (columns.hour)
    list.push({
      type: 'hour',
      options: hourOptions,
      selected: value?.hour() ?? null,
      set: (amount) => base.hour(amount),
    });
  if (columns.minute)
    list.push({
      type: 'minute',
      options: toOptions(minuteUnits, unitName('minute')),
      selected: value?.minute() ?? null,
      set: (amount) => base.hour(hour).minute(amount),
    });
  if (columns.second)
    list.push({
      type: 'second',
      options: toOptions(secondUnits, unitName('second')),
      selected: value?.second() ?? null,
      set: (amount) => base.hour(hour).minute(minute).second(amount),
    });
  if (columns.millisecond)
    list.push({
      type: 'millisecond',
      options: toOptions(
        units.milliseconds(hour, minute, second),
        unitName('millisecond'),
      ),
      selected: value?.millisecond() ?? null,
      set: (amount) =>
        base.hour(hour).minute(minute).second(second).millisecond(amount),
    });
  if (columns.meridiem)
    list.push({
      type: 'meridiem',
      options: meridiemLabels.map((label, index) => ({
        value: index,
        label,
        name: label,
        disabled: allHours.every(
          (unit) => unit.disabled || isAM(unit.value) !== (index === 0),
        ),
      })),
      selected: value ? Number(!isAM(value.hour())) : null,
      set: (index) => {
        const half = allHours.filter(
          (unit) => isAM(unit.value) === (index === 0),
        );
        const target = (base.hour() % 12) + index * 12;
        return base.hour(enabled(half, target));
      },
    });

  const columnRefs = useRef<(HTMLDivElement | null)[]>([]);
  const focusColumn = (index: number) =>
    columnRefs.current[index]
      ?.querySelector<HTMLElement>('[role="option"][tabindex="0"]')
      ?.focus();

  return (
    <div data-tao-time-picker-columns="" className={className} style={style}>
      {list.map((column, index) => (
        <TimeColumn
          key={column.type}
          columnRef={(element) => {
            columnRefs.current[index] = element;
          }}
          label={labels[column.type]}
          type={column.type}
          options={column.options}
          selected={column.selected}
          onSelect={(amount) => pick(column.set(amount))}
          onMoveColumn={(step) => focusColumn(index + step)}
          render={
            cellRender &&
            ((option, originNode) =>
              cellRender(
                column.type === 'meridiem'
                  ? option.value === 0
                    ? 'am'
                    : 'pm'
                  : option.value,
                {
                  originNode,
                  today: template,
                  type: 'time',
                  subType: column.type,
                },
              ))
          }
          itemClassName={itemClassName}
          itemStyle={itemStyle}
        />
      ))}
    </div>
  );
}

interface TimeColumnProps {
  columnRef: (element: HTMLDivElement | null) => void;
  label: string;
  type: TimeColumnType;
  options: ColumnOption[];
  selected: number | null;
  onSelect: (value: number) => void;
  onMoveColumn: (step: number) => void;
  render?: (option: ColumnOption, originNode: ReactNode) => ReactNode;
  itemClassName?: string;
  itemStyle?: CSSProperties;
}

function TimeColumn({
  columnRef,
  label,
  type,
  options,
  selected,
  onSelect,
  onMoveColumn,
  render,
  itemClassName,
  itemStyle,
}: TimeColumnProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const restoreFocus = useRef(false);
  const enabled = options.filter((option) => !option.disabled);
  const tabStop =
    [focused, selected].find((candidate) =>
      enabled.some((option) => option.value === candidate),
    ) ?? enabled[0]?.value;

  useEffect(() => {
    void selected;
    setFocused(null);
    if (listRef.current) centerSelected(listRef.current, 'smooth');
  }, [selected]);

  useEffect(() => {
    if (!restoreFocus.current) return;
    restoreFocus.current = false;
    listRef.current
      ?.querySelector<HTMLElement>('[role="option"][tabindex="0"]')
      ?.focus();
  });

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = enabled.findIndex((option) => option.value === tabStop);
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const next = enabled[(index + step + enabled.length) % enabled.length];
      restoreFocus.current = true;
      setFocused(next?.value ?? null);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      onMoveColumn((event.key === 'ArrowRight') !== rtl ? 1 : -1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      if (tabStop !== undefined) onSelect(tabStop);
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div
      ref={(element) => {
        listRef.current = element;
        columnRef(element);
        if (element) centerSelected(element, 'instant');
      }}
      role="listbox"
      aria-label={label}
      data-tao-time-picker-column={type}
    >
      {options.map((option) => {
        const originNode = <span>{option.label}</span>;
        return (
          <div
            key={option.value}
            role="option"
            aria-label={option.name}
            aria-selected={option.value === selected}
            aria-disabled={option.disabled}
            tabIndex={option.value === tabStop ? 0 : -1}
            data-tao-time-picker-cell=""
            data-tao-selected={option.value === selected || undefined}
            className={itemClassName}
            style={itemStyle}
            onClick={() => !option.disabled && onSelect(option.value)}
            onKeyDown={onKeyDown}
          >
            {render ? render(option, originNode) : originNode}
          </div>
        );
      })}
    </div>
  );
}
