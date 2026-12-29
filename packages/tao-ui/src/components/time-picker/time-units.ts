import dayjs, { type Dayjs } from 'dayjs';

export type TimeColumnType =
  | 'hour'
  | 'minute'
  | 'second'
  | 'millisecond'
  | 'meridiem';

export interface DisabledTimes {
  disabledHours?: () => number[];
  disabledMinutes?: (hour: number) => number[];
  disabledSeconds?: (hour: number, minute: number) => number[];
  disabledMilliseconds?: (
    hour: number,
    minute: number,
    second: number,
  ) => number[];
}

export interface TimeUnit {
  value: number;
  label: string;
  disabled: boolean;
}

export interface TimeRules {
  use12Hours: boolean;
  hourStep?: number;
  minuteStep?: number;
  secondStep?: number;
  millisecondStep?: number;
  hideDisabledOptions?: boolean;
  disabled: DisabledTimes;
}

const pad = (value: number, length = 2) => String(value).padStart(length, '0');
const toStep = (step: number | undefined, fallback = 1) =>
  step && Number.isFinite(step) && step > 0 ? Math.trunc(step) || 1 : fallback;

function generate(
  end: number,
  step: number,
  rules: TimeRules,
  disabled: number[] = [],
  label: (value: number) => string = (value) => pad(value),
): TimeUnit[] {
  const units: TimeUnit[] = [];
  for (let value = 0; value <= end; value += step) {
    const unit = {
      value,
      label: label(value),
      disabled: disabled.includes(value),
    };
    if (!(unit.disabled && rules.hideDisabledOptions)) units.push(unit);
  }
  return units;
}

/** Column units for the given rules; later columns depend on earlier values. */
export function createTimeUnits(rules: TimeRules) {
  const { disabled } = rules;
  return {
    hours: () =>
      generate(
        23,
        toStep(rules.hourStep),
        rules,
        disabled.disabledHours?.(),
        rules.use12Hours ? (value) => pad(value % 12 || 12) : undefined,
      ),
    minutes: (hour: number) =>
      generate(
        59,
        toStep(rules.minuteStep),
        rules,
        disabled.disabledMinutes?.(hour),
      ),
    seconds: (hour: number, minute: number) =>
      generate(
        59,
        toStep(rules.secondStep),
        rules,
        disabled.disabledSeconds?.(hour, minute),
      ),
    milliseconds: (hour: number, minute: number, second: number) =>
      generate(
        999,
        toStep(rules.millisecondStep, 100),
        rules,
        disabled.disabledMilliseconds?.(hour, minute, second),
        (value) => pad(value, 3),
      ),
  };
}

type Units = ReturnType<typeof createTimeUnits>;
type UnitName = 'hour' | 'minute' | 'second' | 'millisecond';

/** Align only units the user can edit, preserving hidden precision. */
export function findValidTime(
  date: Dayjs,
  units: Units,
  columns: Record<TimeColumnType, boolean>,
): Dayjs {
  let next = date;
  const align = (unit: UnitName, list: TimeUnit[]) => {
    const current = next[unit]();
    const match = list.find((item) => item.value === current);
    if (!match || match.disabled) {
      const enabled = list.filter((item) => !item.disabled);
      const target =
        [...enabled].reverse().find((item) => item.value <= current) ??
        enabled[0];
      if (target) next = next[unit](target.value);
    }
    return next[unit]();
  };
  const hour = columns.hour ? align('hour', units.hours()) : next.hour();
  const minute = columns.minute
    ? align('minute', units.minutes(hour))
    : next.minute();
  const second = columns.second
    ? align('second', units.seconds(hour, minute))
    : next.second();
  if (columns.millisecond)
    align('millisecond', units.milliseconds(hour, minute, second));
  return next;
}

/** Whether any unit of the time is disabled by the rules. */
export function isTimeDisabled(date: Dayjs, rules: TimeRules): boolean {
  const { disabled } = rules;
  const [h, m, s] = [date.hour(), date.minute(), date.second()];
  return (
    !!disabled.disabledHours?.().includes(h) ||
    !!disabled.disabledMinutes?.(h).includes(m) ||
    !!disabled.disabledSeconds?.(h, m).includes(s) ||
    !!disabled.disabledMilliseconds?.(h, m, s).includes(date.millisecond())
  );
}

/** Columns shown by a format; locale tokens expand before detection. */
export function getTimeColumns(
  format: string,
  dayjsLocale: string | undefined,
  use12Hours: boolean | undefined,
): Record<TimeColumnType, boolean> {
  const reference = dayjsLocale ? dayjs().locale(dayjsLocale) : dayjs();
  const tokens = format
    .replace(/\[[^\]]*]/g, '')
    .replace(/LTS?|L{1,4}|l{1,4}/g, (token) =>
      reference.localeData().longDateFormat(token),
    )
    .replace(/\[[^\]]*]/g, '');
  const hour = /[Hhk]/.test(tokens);
  const minute = tokens.includes('m');
  const second = tokens.includes('s');
  const any = hour || minute || second;
  return {
    hour: hour || !any,
    minute: minute || !any,
    second: second || !any,
    millisecond: tokens.includes('SSS'),
    meridiem: use12Hours ?? /[aA]/.test(tokens),
  };
}
