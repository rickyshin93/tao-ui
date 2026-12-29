/* biome-ignore-all lint/a11y/noAutofocus: TimePicker exposes the public autoFocus prop matching HTML and antd API */
import * as Popover from '@radix-ui/react-popover';
import dayjs, { type Dayjs } from 'dayjs';
import {
  type AriaAttributes,
  type CSSProperties,
  type FocusEvent,
  type ForwardedRef,
  forwardRef,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { PickerLocale } from '../../locales/types';
import { useTaoConfig, useTaoDirection } from '../../provider/tao-context';
import { TaoPortalScope } from '../../provider/tao-portal-scope';
import { mergeRefs } from '../../utils/refs';
import { cx } from '../../utils/semantic';
import { useNativeFormReset } from '../../utils/use-native-form-reset';
import { Button } from '../button/button';
import {
  formatPickerDate,
  parsePickerDate,
  toDayjsLocale,
} from '../date-picker/date-localization';
import { type TimeCellRenderInfo, TimeColumns } from './time-columns';
import {
  type DisabledTimes,
  getTimeColumns,
  isTimeDisabled,
  type TimeRules,
} from './time-units';
import '../../theme/control.css';
import './time-picker.css';

export type TimePickerSemanticPart =
  | 'root'
  | 'prefix'
  | 'input'
  | 'suffix'
  | 'popup';
export interface TimePickerRef {
  nativeElement: HTMLDivElement;
  focus: (options?: FocusOptions) => void;
  blur: () => void;
}
export interface TimeRangePickerRef extends Omit<TimePickerRef, 'focus'> {
  focus: (index?: number | (FocusOptions & { index?: number })) => void;
}
export interface TimePickerLocale {
  placeholder?: string;
  rangePlaceholder?: [string, string];
}
export interface TimePickerLocaleConfig {
  lang: PickerLocale & {
    placeholder?: string;
    rangePlaceholder?: [string, string];
  };
  timePickerLocale?: TimePickerLocale;
}

type FieldPart = 'root' | 'prefix' | 'input' | 'suffix';
type PopupPart =
  | 'root'
  | 'header'
  | 'body'
  | 'content'
  | 'item'
  | 'footer'
  | 'container';
export type TimePickerClassNames = Partial<Record<FieldPart, string>> & {
  popup?: string | Partial<Record<PopupPart, string>>;
};
export type TimePickerStyles = Partial<Record<FieldPart, CSSProperties>> & {
  popup?: Partial<Record<PopupPart, CSSProperties>>;
};
type SemanticValue<Value, Props> = Value | ((info: { props: Props }) => Value);
type TimeFormat = string | ((value: Dayjs) => string);
export interface TimePickerAllowClear {
  clearIcon?: ReactNode;
  /** Hide the clear entry without disabling the input. */
  disabled?: boolean;
  tabIndex?: number;
  /** Accessible name for the clear button. */
  label?: string;
}
type RangeName = 'start' | 'end';

interface TimeSharedProps
  extends Omit<
      HTMLAttributes<HTMLDivElement>,
      | 'defaultValue'
      | 'onChange'
      | 'onSelect'
      | 'onFocus'
      | 'onBlur'
      | 'onKeyDown'
      | 'placeholder'
      | 'prefix'
      | 'id'
      | 'dir'
    >,
    Pick<
      AriaAttributes,
      | 'aria-label'
      | 'aria-labelledby'
      | 'aria-describedby'
      | 'aria-errormessage'
      | 'aria-invalid'
      | 'aria-required'
    > {
  direction?: 'ltr' | 'rtl';
  /** @deprecated No longer has an effect. */
  prefixCls?: string;
  rootClassName?: string;
  locale?: TimePickerLocaleConfig;
  size?: 'small' | 'medium' | 'middle' | 'large';
  status?: 'error' | 'warning' | 'success' | 'validating';
  variant?: 'outlined' | 'borderless' | 'filled' | 'underlined';
  /** @deprecated Use variant. */
  bordered?: boolean;
  /** @deprecated Use classNames.popup.root. */
  popupClassName?: string;
  /** @deprecated Use classNames.popup.root. */
  dropdownClassName?: string;
  /** @deprecated Use styles.popup.root. */
  popupStyle?: CSSProperties;
  format?: TimeFormat | TimeFormat[];
  use12Hours?: boolean;
  hourStep?: number;
  minuteStep?: number;
  secondStep?: number;
  millisecondStep?: number;
  hideDisabledOptions?: boolean;
  /** @deprecated Use disabledTime. */
  disabledHours?: DisabledTimes['disabledHours'];
  /** @deprecated Use disabledTime. */
  disabledMinutes?: DisabledTimes['disabledMinutes'];
  /** @deprecated Use disabledTime. */
  disabledSeconds?: DisabledTimes['disabledSeconds'];
  /** Require OK before a panel selection becomes the value. Defaults to true. */
  needConfirm?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  allowClear?: boolean | TimePickerAllowClear;
  onClear?: () => void;
  inputReadOnly?: boolean;
  /** Keep invalid typed text in the input after it loses focus. */
  preserveInvalidOnBlur?: boolean;
  autoFocus?: boolean;
  prefix?: ReactNode;
  suffix?: ReactNode;
  /** @deprecated Use suffix. */
  suffixIcon?: ReactNode;
  placement?: 'bottomLeft' | 'bottomRight' | 'topLeft' | 'topRight';
  getPopupContainer?: (trigger: HTMLElement) => HTMLElement;
  renderExtraFooter?: (mode: 'time') => ReactNode;
  panelRender?: (panel: ReactNode) => ReactNode;
  cellRender?: (
    current: number | string,
    info: TimeCellRenderInfo,
  ) => ReactNode;
  onFocus?: (
    event: FocusEvent<HTMLElement>,
    info: { range?: RangeName },
  ) => void;
  onBlur?: (
    event: FocusEvent<HTMLElement>,
    info: { range?: RangeName },
  ) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void;
}

export interface TimePickerProps extends TimeSharedProps {
  id?: string;
  name?: string;
  value?: Dayjs | null;
  defaultValue?: Dayjs | null;
  /** Base time of columns the user has not chosen while empty. */
  defaultOpenValue?: Dayjs;
  /** Strings are null when the value is cleared. */
  onChange?: (time: Dayjs | null, timeString: string | null) => void;
  onCalendarChange?: (
    time: Dayjs,
    timeString: string,
    info: { range?: RangeName },
  ) => void;
  onOk?: (time: Dayjs) => void;
  /** @deprecated Use onCalendarChange. */
  onSelect?: (time: Dayjs) => void;
  disabled?: boolean;
  placeholder?: string;
  disabledTime?: (date: Dayjs) => DisabledTimes;
  showNow?: boolean;
  /** @deprecated Use renderExtraFooter. */
  addon?: () => ReactNode;
  classNames?: SemanticValue<TimePickerClassNames, TimePickerProps>;
  styles?: SemanticValue<TimePickerStyles, TimePickerProps>;
}

type RangeValue = [Dayjs | null | undefined, Dayjs | null | undefined];

export interface TimeRangePickerProps extends TimeSharedProps {
  id?: string | { start?: string; end?: string };
  value?: RangeValue | null;
  defaultValue?: RangeValue | null;
  defaultOpenValue?: Dayjs | Dayjs[];
  /** Both arguments are null when the range is cleared. */
  onChange?: (
    values: [Dayjs | null, Dayjs | null] | null,
    formatString: [string, string],
  ) => void;
  onCalendarChange?: (
    values: [Dayjs | null, Dayjs | null],
    formatString: [string, string],
    info: { range: RangeName },
  ) => void;
  onOk?: (values: [Dayjs | null, Dayjs | null]) => void;
  disabled?: boolean | [boolean, boolean];
  placeholder?: [string, string];
  /** Allow submitting with the start or end left empty. */
  allowEmpty?: boolean | [boolean, boolean];
  /** Swap the ends when the start is later. Defaults to true. */
  order?: boolean;
  separator?: ReactNode;
  disabledTime?: (
    date: Dayjs,
    range: RangeName,
    info: { from?: Dayjs },
  ) => DisabledTimes;
  classNames?: SemanticValue<TimePickerClassNames, TimeRangePickerProps>;
  styles?: SemanticValue<TimePickerStyles, TimeRangePickerProps>;
}

function TimeIcon({ clear = false }: { clear?: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {clear ? (
        <path d="m6 6 12 12M18 6 6 18" />
      ) : (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>
      )}
    </svg>
  );
}

const pair = <T,>(value: T | [T, T] | undefined, fallback: T): [T, T] =>
  Array.isArray(value) ? value : [value ?? fallback, value ?? fallback];
const sameTime = (a: Dayjs | null, b: Dayjs | null) =>
  a === b || (!!a && !!b && a.isSame(b));

function applyTime(
  base: Dayjs,
  value: Dayjs,
  columns: ReturnType<typeof getTimeColumns>,
) {
  let date = base;
  if (columns.hour) date = date.hour(value.hour());
  if (columns.minute) date = date.minute(value.minute());
  if (columns.second) date = date.second(value.second());
  if (columns.millisecond) date = date.millisecond(value.millisecond());
  return date;
}

const RANGE: RangeName[] = ['start', 'end'];

interface CoreProps extends TimeSharedProps {
  range: boolean;
  ids: (string | undefined)[];
  name?: string;
  /** Undefined when uncontrolled. */
  value: (Dayjs | null)[] | undefined;
  defaultValue: (Dayjs | null)[];
  defaultOpenValue: (Dayjs | undefined)[];
  disabledFields: boolean[];
  placeholders: string[];
  allowEmpty: boolean[];
  order: boolean;
  showNow: boolean;
  separator?: ReactNode;
  disabledTime?: (date: Dayjs, index: number, from?: Dayjs) => DisabledTimes;
  classNames?: TimePickerClassNames;
  styles?: TimePickerStyles;
  onValueChange: (values: (Dayjs | null)[], strings: string[]) => void;
  onDraftChange?: (
    values: (Dayjs | null)[],
    strings: string[],
    index: number,
  ) => void;
  onConfirm?: (values: (Dayjs | null)[]) => void;
  handleRef: ForwardedRef<{
    root: HTMLDivElement | null;
    inputs: (HTMLInputElement | null)[];
  }>;
}

function TimePickerCore(props: CoreProps) {
  const {
    range,
    ids,
    name,
    value,
    defaultValue,
    defaultOpenValue,
    disabledFields,
    placeholders,
    allowEmpty,
    order,
    showNow,
    separator = '~',
    disabledTime,
    classNames,
    styles,
    onValueChange,
    onDraftChange,
    onConfirm,
    handleRef,
    // Shared public props
    direction: directionProp,
    prefixCls,
    rootClassName,
    locale,
    size,
    status,
    variant,
    bordered,
    popupClassName,
    dropdownClassName,
    popupStyle,
    format,
    use12Hours,
    hourStep,
    minuteStep,
    secondStep,
    millisecondStep,
    hideDisabledOptions,
    disabledHours,
    disabledMinutes,
    disabledSeconds,
    needConfirm = true,
    open: openProp,
    defaultOpen = false,
    onOpenChange,
    allowClear = true,
    onClear,
    inputReadOnly,
    preserveInvalidOnBlur,
    autoFocus,
    prefix,
    suffix,
    suffixIcon,
    placement = 'bottomLeft',
    getPopupContainer,
    renderExtraFooter,
    panelRender,
    cellRender,
    onFocus,
    onBlur,
    onKeyDown,
    className,
    style,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
    'aria-describedby': ariaDescribedby,
    'aria-errormessage': ariaErrormessage,
    'aria-invalid': ariaInvalid,
    'aria-required': ariaRequired,
    ...rest
  } = props;
  void prefixCls;
  const config = useTaoConfig();
  const lang = locale?.lang;
  const count = range ? 2 : 1;
  const fields = RANGE.slice(0, count).map((_, index) => index);

  // ---- Locale --------------------------------------------------------------
  const pickerLocale = config.locale.pickerLocale;
  const dayjsLocale = lang?.locale
    ? toDayjsLocale(lang.locale)
    : config.locale.dayjsLocale;
  const numberLocale = lang?.locale
    ? lang.locale.replaceAll('_', '-')
    : config.locale.numberLocale;
  const bcp47 = (lang?.locale ?? pickerLocale?.locale ?? 'en_US').replaceAll(
    '_',
    '-',
  );
  const text = (key: keyof PickerLocale) =>
    (lang?.[key] ?? pickerLocale?.[key]) as string | undefined;
  const labels = {
    hour: text('hourSelect') ?? config.locale.hour,
    minute: text('minuteSelect') ?? config.locale.minute,
    second: text('secondSelect') ?? config.locale.second,
    millisecond:
      text('millisecondSelect') ?? config.locale.messages.millisecond,
    meridiem: text('meridiemSelect') ?? config.locale.messages.meridiem,
  };
  const at = (hour: number) =>
    (dayjsLocale ? dayjs().locale(dayjsLocale) : dayjs())
      .hour(hour)
      .format(text('cellMeridiemFormat') ?? 'A');
  const meridiemLabels: [string, string] = [at(9), at(15)];

  // ---- Format --------------------------------------------------------------
  const formats =
    format === undefined ? [] : Array.isArray(format) ? format : [format];
  const baseFormat =
    formats.find((item): item is string => typeof item === 'string') ??
    text('fieldTimeFormat') ??
    (use12Hours ? 'hh:mm:ss A' : 'HH:mm:ss');
  const columns = getTimeColumns(baseFormat, dayjsLocale, use12Hours);
  const display = formats[0] ?? baseFormat;
  const formatTime = (date: Dayjs | null | undefined) =>
    !date
      ? ''
      : typeof display === 'function'
        ? display(date)
        : formatPickerDate(date, display, dayjsLocale);
  const parseTime = (input: string, base?: Dayjs | null) => {
    for (const item of formats.length ? formats : [baseFormat]) {
      if (typeof item !== 'string') continue;
      const parsed = parsePickerDate(input, item, dayjsLocale, numberLocale);
      if (!parsed.isValid()) continue;
      if (!base) return parsed;
      return applyTime(
        base,
        parsed,
        item === baseFormat
          ? columns
          : getTimeColumns(item, dayjsLocale, use12Hours),
      );
    }
    return null;
  };

  // ---- State ---------------------------------------------------------------
  const [innerValue, setInnerValue] = useState(defaultValue);
  const committed = value ?? innerValue;
  const [innerOpen, setInnerOpen] = useState(defaultOpen);
  const allDisabled = disabledFields.every(Boolean);
  const open = !allDisabled && (openProp ?? innerOpen);
  // Panel or typed selections of this open session; undefined = untouched.
  const [edits, setEdits] = useState<(Dayjs | null | undefined)[]>([]);
  const [texts, setTexts] = useState<(string | null)[]>([null, null]);
  const [confirmed, setConfirmed] = useState([false, false]);
  const [activeIndex, setActive] = useState(0);
  const active =
    range && disabledFields[activeIndex] ? 1 - activeIndex : activeIndex;
  const [source, setSource] = useState({ value, disabledFields, open });
  const replaced = fields.some(
    (i) => !Object.is(source.value?.[i]?.valueOf(), value?.[i]?.valueOf()),
  );
  const lockChanged = fields.some(
    (i) => source.disabledFields[i] !== disabledFields[i],
  );
  if (source.open !== open || replaced || lockChanged) {
    setSource({ value, disabledFields, open });
    const closing = source.open && !open;
    if (closing || replaced || lockChanged) {
      const keep = (i: number) =>
        !replaced &&
        !disabledFields[i] &&
        (!closing || (preserveInvalidOnBlur && edits[i] === null));
      setEdits(edits.map((date, i) => (keep(i) ? date : undefined)));
      setTexts(texts.map((text, i) => (keep(i) ? text : null)));
      setConfirmed([false, false]);
    }
  }
  if (allDisabled && innerOpen) setInnerOpen(false);
  const session = fields.map((index) =>
    disabledFields[index] || edits[index] === undefined
      ? (committed[index] ?? null)
      : edits[index],
  );

  const rootRef = useRef<HTMLDivElement>(null);
  useNativeFormReset(
    () => rootRef.current?.closest('form'),
    () => {
      if (value === undefined) setInnerValue(defaultValue);
      setEdits([]);
      setTexts([null, null]);
      setConfirmed([false, false]);
      setActive(0);
      setInnerOpen(false);
    },
  );
  const popupRef = useRef<HTMLDivElement>(null);
  const popupId = useId();
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [resolvedDirection, directionRef] = useTaoDirection(directionProp);
  const mergedRootRef = useMemo(
    () => mergeRefs(rootRef, directionRef),
    [directionRef],
  );
  useImperativeHandle(handleRef, () => ({
    get root() {
      return rootRef.current;
    },
    get inputs() {
      return inputRefs.current;
    },
  }));

  // A blank endpoint belongs to the same day as its peer. Only visible
  // columns may take their initial value from the wall clock.
  const readClock = () => {
    const now = dayjs();
    return applyTime((session[1 - active] ?? now).startOf('day'), now, columns);
  };
  const now = readClock();
  const template = session[active] ?? defaultOpenValue[active] ?? now;
  const rulesFor = (
    index: number,
    date = session[index] ?? defaultOpenValue[index] ?? template,
    from = confirmed[1 - index] || disabledFields[1 - index]
      ? (session[1 - index] ?? undefined)
      : undefined,
  ): TimeRules => {
    const custom = disabledTime?.(date, index, from) ?? {};
    return {
      use12Hours: columns.meridiem,
      hourStep,
      minuteStep,
      secondStep,
      millisecondStep,
      hideDisabledOptions,
      disabled: {
        disabledHours: custom.disabledHours ?? disabledHours,
        disabledMinutes: custom.disabledMinutes ?? disabledMinutes,
        disabledSeconds: custom.disabledSeconds ?? disabledSeconds,
        disabledMilliseconds: custom.disabledMilliseconds,
      },
    };
  };

  const setOpen = (next: boolean) => {
    if (next === open) return;
    setInnerOpen(next);
    onOpenChange?.(next);
  };

  const activeRules = rulesFor(active);
  const validField = (index: number) => {
    if (disabledFields[index]) return true;
    const date = session[index];
    if (!date) return allowEmpty[index] && !texts[index]?.trim();
    return !isTimeDisabled(
      date,
      index === active ? activeRules : rulesFor(index),
    );
  };
  const reverse =
    range &&
    order &&
    session[0] &&
    session[1] &&
    session[0].isAfter(session[1]);
  const ordered = reverse ? [session[1], session[0]] : session;
  const canSubmit = () =>
    fields.every(validField) &&
    (!reverse ||
      ordered.every(
        (date, index) =>
          !disabledFields[index] &&
          date &&
          !isTimeDisabled(
            date,
            rulesFor(index, date, ordered[1 - index] ?? undefined),
          ),
      ));
  const canConfirm = (index: number) =>
    range && !confirmed[1 - index] && !disabledFields[1 - index]
      ? validField(index)
      : canSubmit();

  const submit = (next: (Dayjs | null)[]) => {
    setTexts([null, null]);
    if (value === undefined) setInnerValue(next);
    if (next.some((date, index) => !sameTime(date, committed[index] ?? null)))
      onValueChange(next, next.map(formatTime));
  };

  const close = (reason: 'submit' | 'escape' | 'outside') => {
    if (!open) return;
    if (reason === 'outside' && !needConfirm && canSubmit()) {
      submit(ordered);
    } else if (reason === 'escape') {
      setEdits([]);
      setTexts([null, null]);
    }
    setOpen(false);
  };

  const updateDraft = (index: number, date: Dayjs | null) => {
    const next = [...edits];
    next[index] = date;
    setEdits(next);
    if (date && onDraftChange) {
      const values = [...session];
      values[index] = date;
      onDraftChange(values, values.map(formatTime), index);
    }
  };

  const confirm = (index: number, fromOk = false) => {
    if (!canConfirm(index)) return;
    if (fromOk) onConfirm?.(session);
    const other = 1 - index;
    if (range && !confirmed[other] && !disabledFields[other]) {
      const next = [...confirmed];
      next[index] = true;
      setConfirmed(next);
      setActive(other);
      inputRefs.current[other]?.focus();
      return;
    }
    submit(ordered);
    close('submit');
  };

  const handleBlur = (event: FocusEvent<HTMLElement>, index: number) => {
    const next = event.relatedTarget;
    if (next instanceof Node && popupRef.current?.contains(next)) return;
    if (next instanceof Node && rootRef.current?.contains(next)) {
      if (event.currentTarget === popupRef.current) return;
    } else if (open) {
      // Commit first so Form.Item validates the value that just left the field.
      close('outside');
    } else if (
      texts[index] !== null &&
      !(preserveInvalidOnBlur && edits[index] === null)
    ) {
      // A controlled popup may have rejected every request to open.
      setTexts([null, null]);
      setEdits([]);
    }
    onBlur?.(event, { range: range ? RANGE[index] : undefined });
  };

  // ---- Appearance ----------------------------------------------------------
  const resolvedSize = size === 'middle' ? 'medium' : (size ?? config.size);
  const resolvedVariant =
    variant ?? (bordered === false ? 'borderless' : config.variant);
  const popupNames =
    typeof classNames?.popup === 'string'
      ? { root: classNames.popup }
      : classNames?.popup;
  const clearConfig = typeof allowClear === 'object' ? allowClear : {};
  const showClear =
    allowClear !== false &&
    !clearConfig.disabled &&
    !disabledFields.some((disabled, index) => disabled && committed[index]) &&
    !allDisabled &&
    committed.some(Boolean);
  const nowBlocked = showNow && isTimeDisabled(now, rulesFor(active, now));
  const [side, align] =
    placement === 'topLeft'
      ? (['top', 'start'] as const)
      : placement === 'topRight'
        ? (['top', 'end'] as const)
        : placement === 'bottomRight'
          ? (['bottom', 'end'] as const)
          : (['bottom', 'start'] as const);

  const extra = renderExtraFooter?.('time');
  const showOk = needConfirm;
  const footer =
    extra != null || showOk || showNow ? (
      <div
        data-tao-time-picker-footer=""
        className={popupNames?.footer}
        style={styles?.popup?.footer}
      >
        {extra != null && <div data-tao-time-picker-extra="">{extra}</div>}
        {(showOk || showNow) && (
          <div data-tao-time-picker-actions="">
            {showNow && (
              <Button
                size="small"
                variant="bare"
                disabled={nowBlocked}
                onClick={() => {
                  const current = readClock();
                  if (isTimeDisabled(current, rulesFor(active, current)))
                    return;
                  submit([current]);
                  close('submit');
                }}
              >
                {lang?.now ?? config.locale.now}
              </Button>
            )}
            {showOk && (
              <Button
                size="small"
                disabled={!canConfirm(active)}
                onClick={() => confirm(active, true)}
              >
                {lang?.ok ?? config.locale.ok}
              </Button>
            )}
          </div>
        )}
      </div>
    ) : null;
  const panel = (
    <div
      data-tao-time-picker-panel=""
      className={popupNames?.container}
      style={styles?.popup?.container}
    >
      <TimeColumns
        value={session[active] ?? null}
        template={template}
        columns={columns}
        rules={activeRules}
        labels={labels}
        bcp47={bcp47}
        meridiemLabels={meridiemLabels}
        cellRender={cellRender}
        onSelect={(date) => {
          setTexts(
            texts.map((text, index) => (index === active ? null : text)),
          );
          updateDraft(active, date);
        }}
        className={popupNames?.content}
        style={styles?.popup?.content}
        itemClassName={popupNames?.item}
        itemStyle={styles?.popup?.item}
      />
      {footer}
    </div>
  );

  const renderInput = (index: number) => {
    const disabled = disabledFields[index];
    const fieldText = disabled ? null : texts[index];
    return (
      // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the free-text field keeps the textbox role while announcing and owning its popup state (Modal reads aria-expanded to leave Escape to it).
      <input
        key={index}
        ref={(element) => {
          inputRefs.current[index] = element;
        }}
        id={ids[index]}
        name={name}
        autoFocus={
          index === disabledFields.indexOf(false) ? autoFocus : undefined
        }
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledby}
        aria-describedby={ariaDescribedby}
        aria-errormessage={ariaErrormessage}
        aria-required={ariaRequired}
        aria-invalid={status === 'error' ? true : ariaInvalid}
        aria-busy={status === 'validating' || undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popupId : undefined}
        autoComplete="off"
        data-tao-time-picker-input={range ? RANGE[index] : ''}
        data-tao-active={(range && open && active === index) || undefined}
        className={classNames?.input}
        style={styles?.input}
        value={fieldText ?? formatTime(session[index])}
        placeholder={placeholders[index]}
        disabled={disabled}
        readOnly={inputReadOnly}
        onClick={() => {
          setActive(index);
          setOpen(true);
        }}
        onFocus={(event) => {
          setActive(index);
          setOpen(true);
          onFocus?.(event, { range: range ? RANGE[index] : undefined });
        }}
        onBlur={(event) => handleBlur(event, index)}
        onChange={(event) => {
          const next = [...texts];
          next[index] = event.target.value;
          setTexts(next);
          setOpen(true);
          const input = event.target.value.trim();
          const parsed = input
            ? parseTime(
                input,
                committed[index] ??
                  defaultOpenValue[index] ??
                  session[1 - index]?.startOf('day'),
              )
            : null;
          updateDraft(
            index,
            parsed && !isTimeDisabled(parsed, rulesFor(index, parsed))
              ? parsed
              : null,
          );
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented) return;
          if (event.nativeEvent.isComposing || event.keyCode === 229) return;
          if (event.key === 'Enter') {
            event.preventDefault();
            if (!open) setOpen(true);
            else confirm(index);
          } else if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (!open) return setOpen(true);
            popupRef.current
              ?.querySelector<HTMLElement>('[role="option"][tabindex="0"]')
              ?.focus();
          }
        }}
      />
    );
  };

  const field = (
    // biome-ignore lint/a11y/noStaticElementInteractions: clicks on the field surface focus its input, which owns keyboard interaction.
    // biome-ignore lint/a11y/useKeyWithClickEvents: the inputs handle keyboard interaction.
    <div
      {...rest}
      ref={mergedRootRef}
      dir={resolvedDirection}
      data-tao-time-picker={range ? 'range' : ''}
      data-tao-control=""
      data-tao-size={resolvedSize}
      data-tao-variant={resolvedVariant}
      data-tao-error={status === 'error' || undefined}
      data-tao-warning={status === 'warning' || undefined}
      data-tao-focused={open || undefined}
      data-disabled={allDisabled || undefined}
      data-state={open ? 'open' : 'closed'}
      className={cx(classNames?.root, className, rootClassName)}
      style={{ ...styles?.root, ...style }}
      onClick={(event) => {
        rest.onClick?.(event);
        if (event.target instanceof HTMLInputElement || allDisabled) return;
        inputRefs.current[active]?.focus();
      }}
      onMouseDown={(event) => {
        rest.onMouseDown?.(event);
        // Keep focus in the input when the field surface is pressed.
        if (!(event.target instanceof HTMLInputElement)) event.preventDefault();
      }}
    >
      {prefix != null && (
        <span
          data-tao-time-picker-prefix=""
          className={classNames?.prefix}
          style={styles?.prefix}
        >
          {prefix}
        </span>
      )}
      {renderInput(0)}
      {range && (
        <>
          <span data-tao-time-picker-separator="" aria-hidden="true">
            {separator}
          </span>
          {renderInput(1)}
        </>
      )}
      <span
        data-tao-time-picker-suffix=""
        className={classNames?.suffix}
        style={styles?.suffix}
      >
        {suffix !== undefined ? (
          suffix
        ) : suffixIcon !== undefined ? (
          suffixIcon
        ) : (
          <TimeIcon />
        )}
      </span>
      {showClear && (
        <button
          type="button"
          data-tao-time-picker-clear=""
          aria-label={clearConfig.label ?? lang?.clear ?? config.locale.clear}
          tabIndex={clearConfig.tabIndex}
          onMouseDown={(event) => event.preventDefault()}
          onClick={(event) => {
            event.stopPropagation();
            submit(fields.map(() => null));
            setEdits([]);
            setConfirmed([false, false]);
            onClear?.();
          }}
        >
          {clearConfig.clearIcon ?? <TimeIcon clear />}
        </button>
      )}
    </div>
  );

  return (
    <Popover.Root open={open}>
      <Popover.Anchor asChild>{field}</Popover.Anchor>
      <Popover.Portal
        container={
          open && getPopupContainer && rootRef.current
            ? getPopupContainer(rootRef.current)
            : undefined
        }
      >
        <TaoPortalScope asChild direction={resolvedDirection}>
          <Popover.Content
            ref={popupRef}
            id={popupId}
            data-tao-time-popup=""
            side={side}
            align={align}
            sideOffset={4}
            className={cx(dropdownClassName, popupClassName, popupNames?.root)}
            style={{
              zIndex: 'var(--tao-z-index-popup)' as CSSProperties['zIndex'],
              ...popupStyle,
              ...styles?.popup?.root,
            }}
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
            onEscapeKeyDown={(event) => {
              event.preventDefault();
              close('escape');
            }}
            onInteractOutside={(event) => {
              event.preventDefault();
              const original = event.detail.originalEvent;
              // Focus moving out of either surface is already handled by blur.
              if (
                original.type === 'focusin' &&
                original.relatedTarget instanceof Node &&
                (rootRef.current?.contains(original.relatedTarget) ||
                  popupRef.current?.contains(original.relatedTarget))
              )
                return;
              if (!rootRef.current?.contains(event.target as Node))
                close('outside');
            }}
            onMouseDown={(event) => {
              // Pointer selection keeps focus in the input.
              if (!(event.target as HTMLElement).closest('input, textarea'))
                event.preventDefault();
            }}
            onBlur={(event) => handleBlur(event, active)}
          >
            {panelRender ? panelRender(panel) : panel}
          </Popover.Content>
        </TaoPortalScope>
      </Popover.Portal>
    </Popover.Root>
  );
}

function resolveSemantic<Props>(
  props: Props & {
    classNames?: SemanticValue<TimePickerClassNames, Props>;
    styles?: SemanticValue<TimePickerStyles, Props>;
  },
) {
  return {
    classNames:
      typeof props.classNames === 'function'
        ? props.classNames({ props })
        : props.classNames,
    styles:
      typeof props.styles === 'function'
        ? props.styles({ props })
        : props.styles,
  };
}

type CoreHandle = {
  root: HTMLDivElement | null;
  inputs: (HTMLInputElement | null)[];
};

const SingleTimePicker = forwardRef<TimePickerRef, TimePickerProps>(
  (props, ref) => {
    const handle = useRef<CoreHandle>(null);
    useImperativeHandle(ref, () => ({
      get nativeElement() {
        return handle.current?.root as HTMLDivElement;
      },
      focus: (options) => handle.current?.inputs[0]?.focus(options),
      blur: () => handle.current?.inputs[0]?.blur(),
    }));
    const config = useTaoConfig();
    const {
      id,
      value,
      defaultValue,
      defaultOpenValue,
      onChange,
      onCalendarChange,
      onOk,
      onSelect,
      disabled = config.disabled,
      placeholder,
      disabledTime,
      showNow = true,
      addon,
      renderExtraFooter,
      classNames: _classNames,
      styles: _styles,
      ...shared
    } = props;
    const { locale } = props;
    return (
      <TimePickerCore
        {...shared}
        {...resolveSemantic(props)}
        handleRef={handle}
        range={false}
        ids={[id]}
        value={'value' in props ? [value ?? null] : undefined}
        defaultValue={[defaultValue ?? null]}
        defaultOpenValue={[defaultOpenValue]}
        disabledFields={[disabled]}
        placeholders={[
          placeholder ??
            locale?.timePickerLocale?.placeholder ??
            locale?.lang.placeholder ??
            config.locale.selectTime ??
            'Select time',
        ]}
        allowEmpty={[false]}
        order={false}
        showNow={showNow}
        renderExtraFooter={renderExtraFooter ?? addon}
        disabledTime={disabledTime && ((date) => disabledTime(date))}
        onValueChange={([time], [text]) => onChange?.(time, time ? text : null)}
        onDraftChange={([time], [text]) => {
          if (!time) return;
          onCalendarChange?.(time, text, {});
          onSelect?.(time);
        }}
        onConfirm={([time]) => time && onOk?.(time)}
      />
    );
  },
);
SingleTimePicker.displayName = 'TimePicker';

export const TimeRangePicker = forwardRef<
  TimeRangePickerRef,
  TimeRangePickerProps
>((props, ref) => {
  const handle = useRef<CoreHandle>(null);
  useImperativeHandle(ref, () => ({
    get nativeElement() {
      return handle.current?.root as HTMLDivElement;
    },
    focus: (target) => {
      const options = typeof target === 'object' ? target : undefined;
      const index = typeof target === 'number' ? target : options?.index;
      const inputs = handle.current?.inputs;
      const input =
        index === undefined
          ? inputs?.find((field) => field && !field.disabled)
          : inputs?.[index];
      input?.focus(options);
    },
    blur: () => {
      for (const input of handle.current?.inputs ?? []) input?.blur();
    },
  }));
  const config = useTaoConfig();
  const {
    id,
    value,
    defaultValue,
    defaultOpenValue,
    onChange,
    onCalendarChange,
    onOk,
    disabled = config.disabled,
    placeholder,
    allowEmpty,
    order = true,
    disabledTime,
    classNames: _classNames,
    styles: _styles,
    ...shared
  } = props;
  const { locale } = props;
  const toPair = (range: RangeValue | null | undefined) => [
    range?.[0] ?? null,
    range?.[1] ?? null,
  ];
  const ids = typeof id === 'object' ? [id.start, id.end] : [id, undefined];
  const openValues = Array.isArray(defaultOpenValue)
    ? defaultOpenValue
    : [defaultOpenValue, defaultOpenValue];
  const asTuple = (values: (Dayjs | null)[]) =>
    [values[0], values[1]] as [Dayjs | null, Dayjs | null];
  return (
    <TimePickerCore
      {...shared}
      {...resolveSemantic(props)}
      handleRef={handle}
      range
      ids={ids}
      value={'value' in props ? toPair(value) : undefined}
      defaultValue={toPair(defaultValue)}
      defaultOpenValue={openValues}
      disabledFields={pair(disabled, false)}
      placeholders={
        placeholder ??
        locale?.timePickerLocale?.rangePlaceholder ??
        locale?.lang.rangePlaceholder ?? [
          config.locale.startTime ?? 'Start time',
          config.locale.endTime ?? 'End time',
        ]
      }
      allowEmpty={pair(allowEmpty, false)}
      order={order}
      showNow={false}
      disabledTime={
        disabledTime &&
        ((date, index, from) => disabledTime(date, RANGE[index], { from }))
      }
      onValueChange={(values, strings) => {
        const empty = values.every((date) => !date);
        // Matches the former engine: a cleared range reports null for both.
        onChange?.(
          empty ? null : asTuple(values),
          (empty ? null : [strings[0], strings[1]]) as [string, string],
        );
      }}
      onDraftChange={(values, strings, index) =>
        onCalendarChange?.(asTuple(values), [strings[0], strings[1]], {
          range: RANGE[index],
        })
      }
      onConfirm={(values) => onOk?.(asTuple(values))}
    />
  );
});
TimeRangePicker.displayName = 'TimePicker.RangePicker';

export const TimePicker = Object.assign(SingleTimePicker, {
  RangePicker: TimeRangePicker,
});
