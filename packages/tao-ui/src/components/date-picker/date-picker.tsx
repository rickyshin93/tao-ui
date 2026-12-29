import * as Popover from '@radix-ui/react-popover';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import {
  type AriaAttributes,
  type CSSProperties,
  type ForwardedRef,
  forwardRef,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  type TaoSize,
  type TaoStatus,
  type TaoVariant,
  useTaoConfig,
  useTaoDirection,
} from '../../provider/tao-context';
import { TaoPortalScope } from '../../provider/tao-provider';
import { useIsMobile } from '../../utils/breakpoint';
import { fieldBlur } from '../../utils/field-blur';
import { useMobileTitle } from '../../utils/field-label';
import { mergeRefs } from '../../utils/refs';
import {
  cx,
  type SemanticClassNames,
  type SemanticStyles,
} from '../../utils/semantic';
import { useNativeFormReset } from '../../utils/use-native-form-reset';
import { Button } from '../button/button';
import { Drawer } from '../drawer/drawer';
import { getTimeColumns } from '../time-picker/time-units';
import { CalendarGrid } from './calendar/calendar-grid';
import { CalendarHeader } from './calendar/calendar-header';
import { MonthGrid } from './calendar/month-grid';
import { TimePanel } from './calendar/time-panel';
import { YearGrid } from './calendar/year-grid';
import '../../theme/control.css';
import './date-picker.css';
import { formatPickerDate, parsePickerDate } from './date-localization';
import { Presets } from './presets';
import {
  getDefaultFormat,
  type PanelMode,
  type PickerRef,
  type PresetItem,
  type TimeConfig,
} from './types';
import { usePickerInput } from './use-picker-input';

export type { PickerRef } from './types';

export type DatePickerSemanticPart =
  | 'root'
  | 'input'
  | 'popup'
  | 'calendar'
  | 'cell'
  | 'footer';

export interface DatePickerProps
  extends Pick<
    AriaAttributes,
    | 'aria-label'
    | 'aria-labelledby'
    | 'aria-describedby'
    | 'aria-errormessage'
    | 'aria-invalid'
    | 'aria-required'
  > {
  direction?: 'ltr' | 'rtl';
  id?: string;
  onBlur?: React.FocusEventHandler<HTMLElement>;
  value?: Dayjs | null;
  defaultValue?: Dayjs | null;
  onChange?: (date: Dayjs | null, dateString: string) => void;
  picker?: 'date' | 'month' | 'year';
  showTime?: boolean | TimeConfig;
  format?: string;
  disabledDate?: (date: Dayjs) => boolean;
  minDate?: Dayjs;
  maxDate?: Dayjs;
  presets?: PresetItem[];
  placeholder?: string;
  size?: TaoSize;
  variant?: TaoVariant;
  disabled?: boolean;
  allowClear?: boolean;
  prefix?: ReactNode;
  suffixIcon?: ReactNode;
  status?: TaoStatus;
  ref?: Ref<PickerRef>;
  mobile?: boolean;
  /** Mobile drawer title. Defaults to the Form.Item/FormField label, then locale text. */
  mobileTitle?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  style?: CSSProperties;
  classNames?: SemanticClassNames<DatePickerSemanticPart>;
  styles?: SemanticStyles<DatePickerSemanticPart>;
}

export const DatePicker = forwardRef(function DatePicker(
  props: DatePickerProps,
  ref: ForwardedRef<PickerRef>,
) {
  const {
    value,
    defaultValue,
    onChange,
    picker = 'date',
    showTime,
    format: formatProp,
    disabledDate,
    minDate,
    maxDate,
    presets,
    placeholder,
    size,
    variant,
    disabled,
    allowClear = true,
    prefix,
    suffixIcon,
    status,
    mobile,
    open: controlledOpen,
    onOpenChange,
    className,
    style,
    classNames,
    styles,
  } = props;
  const popupId = useId();
  const popupRef = useRef<HTMLDivElement>(null);
  const keyboardOpenRef = useRef(false);
  const ctx = useTaoConfig();
  const resolvedSize = size ?? ctx.size;
  const resolvedVariant = variant ?? ctx.variant;
  const resolvedDisabled = disabled ?? ctx.disabled;
  const autoMobile = useIsMobile();
  const isMobile = mobile ?? autoMobile;
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);
  const [direction, directionRef] = useTaoDirection(props.direction);
  const mergedMobileRef = useMemo(
    () => mergeRefs(mobileTriggerRef, directionRef),
    [directionRef],
  );
  const inputRef = useRef<HTMLInputElement>(null);

  useImperativeHandle(
    ref,
    () => ({
      focus: () =>
        (isMobile ? mobileTriggerRef.current : inputRef.current)?.focus(),
      blur: () => {
        mobileTriggerRef.current?.blur();
        inputRef.current?.blur();
      },
      get nativeElement() {
        return isMobile ? mobileTriggerRef.current : inputRef.current;
      },
    }),
    [isMobile],
  );

  const fmt = formatProp ?? getDefaultFormat(picker, showTime);
  const dayjsLocale = ctx.locale.dayjsLocale;
  const numberLocale = ctx.locale.numberLocale;
  const formatValue = useCallback(
    (date: Dayjs | null | undefined) =>
      formatPickerDate(date, fmt, dayjsLocale),
    [fmt, dayjsLocale],
  );
  const defaultPlaceholder = placeholder ?? fmt;
  const drawerTitle = useMobileTitle(
    props.mobileTitle,
    showTime ? ctx.locale.dateTime : ctx.locale.selectDate,
  );

  const isDateBlocked = useCallback(
    (date: Dayjs) => {
      const granularity = picker === 'date' ? 'day' : picker;
      return (
        !date.isValid() ||
        Boolean(disabledDate?.(date)) ||
        (minDate != null && date.isBefore(minDate, granularity)) ||
        (maxDate != null && date.isAfter(maxDate, granularity))
      );
    },
    [picker, disabledDate, minDate, maxDate],
  );

  const isValueControlled = 'value' in props;
  const [internalValue, setInternalValue] = useState<Dayjs | null>(
    defaultValue ?? null,
  );
  const resolvedValue = isValueControlled ? (value ?? null) : internalValue;
  const displayValue = formatValue(resolvedValue);
  const [inputValue, setInputValue] = usePickerInput(
    displayValue,
    resolvedDisabled,
  );
  const emitChange = useCallback(
    (next: Dayjs | null, dateString: string) => {
      if (resolvedDisabled) return;
      setInputValue(isValueControlled ? displayValue : dateString);
      if (!isValueControlled) setInternalValue(next);
      onChange?.(next, dateString);
    },
    [
      displayValue,
      isValueControlled,
      onChange,
      resolvedDisabled,
      setInputValue,
    ],
  );

  const [internalOpen, setInternalOpen] = useState(false);
  if (resolvedDisabled && internalOpen) setInternalOpen(false);
  const isOpen = controlledOpen ?? (!resolvedDisabled && internalOpen);
  const setOpen = useCallback(
    (v: boolean) => {
      if (v === isOpen) return;
      setInternalOpen(v);
      onOpenChange?.(v);
    },
    [isOpen, onOpenChange],
  );

  const [viewDate, setViewDate] = useState<Dayjs>(
    () => resolvedValue ?? dayjs(),
  );
  const [panelMode, setPanelMode] = useState<PanelMode>(picker);
  const [timeScrollKey, setTimeScrollKey] = useState(0);
  useNativeFormReset(
    () => (isMobile ? mobileTriggerRef.current : inputRef.current)?.form,
    () => {
      const next = isValueControlled ? resolvedValue : (defaultValue ?? null);
      if (!isValueControlled) setInternalValue(next);
      setInputValue(formatValue(next));
      setInternalOpen(false);
      setPanelMode(picker);
      setViewDate(next ?? dayjs());
    },
  );
  const typedValue = useMemo(() => {
    if (inputValue === displayValue || !inputValue.trim()) return null;
    const parsed = parsePickerDate(
      inputValue.trim(),
      fmt,
      dayjsLocale,
      numberLocale,
    );
    return isDateBlocked(parsed) ? null : parsed;
  }, [inputValue, displayValue, fmt, dayjsLocale, numberLocale, isDateBlocked]);
  const panelValue = typedValue ?? resolvedValue;

  const viewKey = isOpen
    ? `${picker}:${resolvedValue?.format('YYYY-MM-DD') ?? ''}`
    : null;
  const openPicker = useRef<string | null>(null);
  const browsing = useRef<PanelMode | null>(null);
  const navigate = (date: Dayjs) => {
    browsing.current = picker;
    setViewDate(date);
  };
  useEffect(() => {
    if (!viewKey || browsing.current !== picker) browsing.current = null;
    if (viewKey && openPicker.current !== viewKey && !browsing.current) {
      setViewDate(panelValue ?? dayjs());
      setPanelMode(picker);
      setTimeScrollKey((k) => k + 1);
    }
    openPicker.current = viewKey;
  }, [viewKey, picker, panelValue]);

  useEffect(() => {
    if (!typedValue) return;
    setViewDate(typedValue);
    setPanelMode(picker);
    setTimeScrollKey((k) => k + 1);
  }, [typedValue, picker]);

  // Time state
  const timeValue = useMemo(
    () => ({
      hour: panelValue?.hour() ?? 0,
      minute: panelValue?.minute() ?? 0,
      second: panelValue?.second() ?? 0,
    }),
    [panelValue],
  );

  const handleDateSelect = useCallback(
    (date: Dayjs) => {
      let result = date;
      if (showTime && panelValue) {
        result = date
          .hour(panelValue.hour())
          .minute(panelValue.minute())
          .second(panelValue.second())
          .millisecond(panelValue.millisecond());
      }
      if (isDateBlocked(result)) return;
      if (!showTime) {
        emitChange(result, formatValue(result));
        setOpen(false);
      } else {
        emitChange(result, formatValue(result));
        // Keep open for time selection
      }
    },
    [emitChange, formatValue, showTime, panelValue, setOpen, isDateBlocked],
  );

  const handleMonthSelect = useCallback(
    (date: Dayjs) => {
      if (picker === 'month') {
        emitChange(date, formatValue(date));
        setOpen(false);
      } else {
        setViewDate(date);
        setPanelMode('date');
      }
    },
    [picker, emitChange, formatValue, setOpen],
  );

  const handleYearSelect = useCallback(
    (date: Dayjs) => {
      if (picker === 'year') {
        emitChange(date, formatValue(date));
        setOpen(false);
      } else {
        setViewDate((current) => current.year(date.year()));
        setPanelMode(picker === 'month' ? 'month' : 'date');
      }
    },
    [picker, emitChange, formatValue, setOpen],
  );

  const handleTimeChange = useCallback(
    (h: number, m: number, s: number) => {
      const base = panelValue ?? dayjs().startOf('day');
      const result = base.hour(h).minute(m).second(s);
      if (resolvedDisabled || isDateBlocked(result)) return;
      emitChange(result, formatValue(result));
    },
    [panelValue, resolvedDisabled, isDateBlocked, emitChange, formatValue],
  );

  const handleClear = useCallback(
    (e: React.SyntheticEvent) => {
      e.stopPropagation();
      emitChange(null, '');
    },
    [emitChange],
  );

  const handlePresetSelect = useCallback(
    (val: unknown) => {
      const d = val as Dayjs;
      if (isDateBlocked(d)) return;
      emitChange(d, formatValue(d));
      setOpen(false);
    },
    [emitChange, formatValue, setOpen, isDateBlocked],
  );

  const handleNow = useCallback(() => {
    const now = dayjs();
    if (resolvedDisabled || isDateBlocked(now)) return;
    emitChange(now, formatValue(now));
    setViewDate(now);
    setPanelMode('date');
    setTimeScrollKey((k) => k + 1);
  }, [resolvedDisabled, isDateBlocked, emitChange, formatValue]);

  const showClearBtn = allowClear && resolvedValue && !resolvedDisabled;

  const commitInputValue = useCallback(() => {
    const text = inputValue.trim();
    if (!text) {
      if (displayValue) emitChange(null, '');
      setInputValue(isValueControlled ? displayValue : '');
      setOpen(false);
      return true;
    }

    const parsed = parsePickerDate(text, fmt, dayjsLocale, numberLocale);
    if (isDateBlocked(parsed)) {
      setInputValue(displayValue);
      return false;
    }

    const formatted = formatValue(parsed);
    setInputValue(isValueControlled ? displayValue : formatted);
    setViewDate(parsed);
    if (formatted !== displayValue) emitChange(parsed, formatted);
    setOpen(false);
    return true;
  }, [
    displayValue,
    fmt,
    dayjsLocale,
    numberLocale,
    formatValue,
    inputValue,
    setInputValue,
    isValueControlled,
    isDateBlocked,
    emitChange,
    setOpen,
  ]);

  const showTimePanel = !!(showTime && panelMode === 'date');
  const timeUnits =
    showTimePanel && getTimeColumns(fmt, dayjsLocale, undefined);
  const today = isOpen && showTimePanel ? dayjs() : null;
  const nowBlocked = today != null && isDateBlocked(today);
  const timeBlocked =
    today != null && (panelValue ? isDateBlocked(panelValue) : nowBlocked);
  const isPanelDateDisabled = (date: Dayjs) =>
    resolvedDisabled || Boolean(disabledDate?.(date));
  // Navigation panels stay usable while the period has any selectable value.
  const isPeriodDisabled = (period: Dayjs, unit: 'month' | 'year') => {
    if (resolvedDisabled) return true;
    const step = picker === 'date' ? 'day' : 'month';
    for (
      let d = period.startOf(unit);
      d.isSame(period, unit);
      d = d.add(1, step)
    )
      if (!isDateBlocked(d)) return false;
    return true;
  };

  const datePanel = (
    <>
      <CalendarHeader
        viewDate={viewDate}
        panelMode={panelMode}
        onViewDateChange={navigate}
        onPanelModeChange={(mode) => {
          browsing.current = picker;
          setPanelMode(mode);
        }}
      />
      <div data-tao-picker-body="">
        {panelMode === 'date' && (
          <CalendarGrid
            viewDate={viewDate}
            value={panelValue}
            onSelect={handleDateSelect}
            onViewDateChange={navigate}
            disabledDate={isPanelDateDisabled}
            minDate={minDate}
            maxDate={maxDate}
            className={classNames?.calendar}
            style={styles?.calendar}
            cellClassName={classNames?.cell}
            cellStyle={styles?.cell}
          />
        )}
        {panelMode === 'month' && (
          <MonthGrid
            viewDate={viewDate}
            value={panelValue}
            onSelect={handleMonthSelect}
            disabledDate={
              picker === 'month'
                ? isPanelDateDisabled
                : (date) => isPeriodDisabled(date, 'month')
            }
            minDate={minDate}
            maxDate={maxDate}
          />
        )}
        {(panelMode === 'year' || panelMode === 'decade') && (
          <YearGrid
            viewDate={viewDate}
            value={panelValue}
            onSelect={handleYearSelect}
            disabledDate={
              picker === 'year'
                ? isPanelDateDisabled
                : (date) => isPeriodDisabled(date, 'year')
            }
            minDate={minDate}
            maxDate={maxDate}
          />
        )}
      </div>
    </>
  );

  // Panel content (shared between desktop popover and mobile drawer)
  const panelContent = (
    <div
      data-tao-picker-panel=""
      data-tao-has-time={showTimePanel || undefined}
      className={isMobile ? classNames?.popup : undefined}
      style={isMobile ? styles?.popup : undefined}
    >
      {timeUnits ? (
        <div data-tao-picker-datetime="">
          <div data-tao-picker-date-side="">{datePanel}</div>
          <div data-tao-picker-time="">
            <div data-tao-time-header="">
              {(['hour', 'minute', 'second'] as const)
                .filter((unit) => timeUnits[unit])
                .map((unit) => String(timeValue[unit]).padStart(2, '0'))
                .join(':')}
            </div>
            <TimePanel
              hour={timeValue.hour}
              minute={timeValue.minute}
              second={timeValue.second}
              disabled={resolvedDisabled || timeBlocked}
              onChange={handleTimeChange}
              config={typeof showTime === 'object' ? showTime : undefined}
              format={fmt}
              scrollKey={timeScrollKey}
            />
          </div>
        </div>
      ) : (
        datePanel
      )}
      {presets && presets.length > 0 && (
        <Presets
          items={presets}
          disabled={resolvedDisabled}
          onSelect={handlePresetSelect}
        />
      )}
      {showTimePanel && (
        <div
          data-tao-picker-footer=""
          className={classNames?.footer}
          style={styles?.footer}
        >
          <Button
            variant="secondary"
            size="small"
            disabled={resolvedDisabled || nowBlocked}
            data-tao-picker-footer-btn=""
            onClick={handleNow}
          >
            {ctx.locale.now}
          </Button>
          <Button
            size="small"
            disabled={false}
            data-tao-picker-footer-btn=""
            data-tao-primary=""
            onClick={() => {
              if (inputValue === displayValue || !commitInputValue())
                setOpen(false);
            }}
          >
            {ctx.locale.ok}
          </Button>
        </div>
      )}
    </div>
  );

  const pickerIcons = (
    <span
      data-tao-picker-icons=""
      data-tao-clearable={showClearBtn || undefined}
    >
      {showClearBtn && (
        // biome-ignore lint/a11y/useSemanticElements: nested buttons are invalid in the mobile trigger; the desktop trigger shares this content.
        <span
          data-tao-picker-clear=""
          onMouseDown={(event) => event.preventDefault()}
          onClick={(event) => {
            event.stopPropagation();
            handleClear(event);
          }}
          aria-label={ctx.locale.clear}
          role="button"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              event.stopPropagation();
              handleClear(event);
            }
          }}
        >
          <CloseIcon />
        </span>
      )}
      <span data-tao-picker-suffix="">{suffixIcon ?? <CalendarIcon />}</span>
    </span>
  );

  const controlAria = {
    'aria-label': props['aria-label'],
    'aria-labelledby': props['aria-labelledby'],
    'aria-describedby': props['aria-describedby'],
    'aria-errormessage': props['aria-errormessage'],
    'aria-invalid': status === 'error' ? true : props['aria-invalid'],
    'aria-haspopup': 'dialog' as const,
    'aria-expanded': isOpen,
  };

  const focusCalendar = () => {
    const popup = popupRef.current;
    const target =
      popup?.querySelector<HTMLButtonElement>(
        '[data-tao-calendar-date][data-tao-selected]:not(:disabled)',
      ) ??
      popup?.querySelector<HTMLButtonElement>(
        '[data-tao-calendar-cell-button][tabindex="0"]:not(:disabled)',
      ) ??
      popup?.querySelector<HTMLButtonElement>(
        '[data-tao-calendar-date]:not(:disabled)',
      ) ??
      popup?.querySelector<HTMLButtonElement>('button:not(:disabled)');
    target?.focus();
  };

  const openFromKeyboard = () => {
    if (isOpen) {
      focusCalendar();
    } else {
      keyboardOpenRef.current = true;
      setOpen(true);
    }
  };

  const mobileTrigger = (
    <button
      ref={mergedMobileRef}
      onBlur={isOpen ? undefined : props.onBlur}
      dir={direction}
      id={props.id}
      {...controlAria}
      type="button"
      data-tao-control=""
      data-tao-picker-trigger=""
      data-tao-size={resolvedSize}
      data-tao-variant={resolvedVariant}
      data-tao-error={status === 'error' || undefined}
      data-tao-warning={status === 'warning' || undefined}
      disabled={resolvedDisabled}
      onClick={() => setOpen(true)}
      className={cx(classNames?.root, className)}
      style={{ ...styles?.root, ...style }}
    >
      {prefix != null && <span data-tao-picker-prefix="">{prefix}</span>}
      <span
        data-tao-picker-input=""
        className={classNames?.input}
        style={styles?.input}
      >
        {displayValue || (
          <span data-tao-picker-placeholder="">{defaultPlaceholder}</span>
        )}
      </span>
      {pickerIcons}
    </button>
  );

  const desktopTrigger = (
    // biome-ignore lint/a11y/noStaticElementInteractions: the input surface forwards pointer activation; the inputs handle keyboard interaction.
    // biome-ignore lint/a11y/useKeyWithClickEvents: the inputs handle keyboard interaction.
    <div
      ref={directionRef}
      onBlur={fieldBlur(props.onBlur, () => popupRef.current)}
      dir={direction}
      data-tao-control=""
      data-tao-picker-trigger=""
      onClick={() => !resolvedDisabled && setOpen(!isOpen)}
      data-tao-size={resolvedSize}
      data-tao-variant={resolvedVariant}
      data-tao-error={status === 'error' || undefined}
      data-tao-warning={status === 'warning' || undefined}
      data-disabled={resolvedDisabled || undefined}
      className={cx(classNames?.root, className)}
      style={{ ...styles?.root, ...style }}
    >
      {prefix != null && <span data-tao-picker-prefix="">{prefix}</span>}
      <input
        ref={inputRef}
        id={props.id}
        {...controlAria}
        role="combobox"
        aria-expanded={isOpen}
        aria-autocomplete="none"
        aria-required={props['aria-required']}
        aria-controls={isOpen ? popupId : undefined}
        data-tao-picker-input=""
        className={classNames?.input}
        style={styles?.input}
        value={inputValue}
        placeholder={defaultPlaceholder}
        disabled={resolvedDisabled}
        onChange={(event) => setInputValue(event.target.value)}
        onBlur={(event) => {
          if (
            event.relatedTarget instanceof HTMLElement &&
            popupRef.current?.contains(event.relatedTarget)
          ) {
            return;
          }
          keyboardOpenRef.current = false;
          commitInputValue();
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || event.keyCode === 229) return;
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            openFromKeyboard();
          } else if (event.key === 'Enter') {
            event.preventDefault();
            commitInputValue();
          } else if (event.key === 'Escape') {
            setInputValue(displayValue);
            setOpen(false);
          }
        }}
      />
      {pickerIcons}
    </div>
  );

  if (isMobile) {
    return (
      <>
        {mobileTrigger}
        <Drawer
          direction={direction}
          open={isOpen}
          onClose={() => setOpen(false)}
          placement="bottom"
          title={drawerTitle}
          height="auto"
        >
          {panelContent}
        </Drawer>
      </>
    );
  }

  return (
    <Popover.Root open={isOpen} onOpenChange={setOpen}>
      <Popover.Anchor asChild>{desktopTrigger}</Popover.Anchor>
      <Popover.Portal>
        <TaoPortalScope asChild direction={direction}>
          <Popover.Content
            id={popupId}
            ref={popupRef}
            onBlur={fieldBlur(
              props.onBlur,
              () => inputRef.current?.parentElement,
            )}
            aria-label={
              props['aria-label'] ??
              (showTime ? ctx.locale.dateTime : defaultPlaceholder)
            }
            data-tao-picker-dropdown=""
            sideOffset={4}
            align="start"
            className={classNames?.popup}
            style={styles?.popup}
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              if (keyboardOpenRef.current) focusCalendar();
              keyboardOpenRef.current = false;
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              if (
                document.activeElement === document.body ||
                popupRef.current?.contains(document.activeElement)
              ) {
                inputRef.current?.focus();
              }
            }}
          >
            {panelContent}
          </Popover.Content>
        </TaoPortalScope>
      </Popover.Portal>
    </Popover.Root>
  );
});

function CalendarIcon() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 2v4M16 2v4" />
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <path d="M3 10h18" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}
