import {
  type ChangeEvent,
  type FocusEvent,
  type KeyboardEvent,
  type MutableRefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTaoConfig } from '../provider/tao-provider';
import {
  countAnchored,
  findCursorAt,
  isThousandSepBeforeCursor,
  reposition,
} from './cursor';
import { format, padOnBlur, parse, truncateDecimals } from './format';
import { normalizeDigits, resolveNumberFormat } from './locale';
import { fromPercent, toPercent } from './percentage';
import type { FormatOptions, PadDecimalsOnBlur } from './types';
import {
  clampToRange,
  isValidCanonical,
  stripDisallowedSign,
  toCanonical,
} from './validate';

export interface UseNumberInputOptions extends Partial<FormatOptions> {
  /** BCP 47 locale. Defaults to the provider's number locale. */
  locale?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onBlur?: (value: string) => void;
  decimalPlaces?: number;
  padDecimalsOnBlur?: PadDecimalsOnBlur;
  isPercentage?: boolean;
  allowNegative?: boolean;
  min?: number;
  max?: number;
  disabled?: boolean;
}

export interface UseNumberInputReturn {
  inputProps: {
    value: string;
    disabled?: boolean;
    onChange: (e: ChangeEvent<HTMLInputElement>) => void;
    onBlur: (e: FocusEvent<HTMLInputElement>) => void;
    onFocus: (e: FocusEvent<HTMLInputElement>) => void;
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void;
    ref: MutableRefObject<HTMLInputElement | null>;
    inputMode: 'decimal' | 'numeric';
  };
  value: string;
  displayValue: string;
}

export function useNumberInput(
  opts: UseNumberInputOptions,
): UseNumberInputReturn {
  const {
    value: externalValue,
    defaultValue,
    onChange,
    onBlur,
    locale: localeProp,
    decimalSeparator,
    thousandsSeparator: thousandsSeparatorProp,
    decimalPlaces = 2,
    padDecimalsOnBlur: padMode = 'never',
    isPercentage = false,
    allowNegative = false,
    min,
    max,
    disabled: disabledProp,
  } = opts;

  // Form can supply a number from initialValues or setFieldsValue.
  const value =
    typeof externalValue === 'number'
      ? toCanonical(externalValue)
      : externalValue;

  const config = useTaoConfig();
  const disabled = disabledProp ?? config.disabled;
  const locale = localeProp ?? config.locale.numberLocale;
  const fmtOpts = useMemo(() => {
    const options = resolveNumberFormat(locale, {
      decimalSeparator,
      thousandsSeparator: thousandsSeparatorProp,
    });
    const group = options.thousandsSeparator;
    if (
      thousandsSeparatorProp &&
      (/\p{Nd}/u.test(normalizeDigits(group, options)) ||
        group.includes(options.decimalSeparator))
    ) {
      throw new RangeError(
        'Grouping text cannot contain digits or the decimal separator',
      );
    }
    return options;
  }, [locale, decimalSeparator, thousandsSeparatorProp]);
  const thousandsSeparator = fmtOpts.thousandsSeparator;

  const canonicalToDisplay = (actual: string): string => {
    const canonical = isPercentage ? toPercent(actual) : actual;
    return format(canonical, fmtOpts);
  };

  const isValueControlled = 'value' in opts;
  const [buffer, setBuffer] = useState(() => ({
    display: canonicalToDisplay(
      isValueControlled ? (value ?? '') : (defaultValue ?? ''),
    ),
    format: fmtOpts,
    isPercentage,
  }));
  const displayBuffer = buffer.display;
  const setDisplayBuffer = (display: string) =>
    setBuffer({ display, format: fmtOpts, isPercentage });

  const isFocusedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const pendingCursorRef = useRef<{
    display: string;
    start: number;
    end: number;
  } | null>(null);

  useLayoutEffect(() => {
    if (buffer.format === fmtOpts && buffer.isPercentage === isPercentage)
      return;
    const previousCanonical = parse(buffer.display, buffer.format);
    const useExternalValue = isValueControlled && !isFocusedRef.current;
    const actual = useExternalValue
      ? (value ?? '')
      : buffer.isPercentage
        ? fromPercent(previousCanonical)
        : previousCanonical;
    let canonical = isPercentage ? toPercent(actual) : actual;
    if (
      !useExternalValue &&
      previousCanonical.endsWith('.') &&
      !canonical.includes('.')
    )
      canonical += '.';
    const display = format(canonical, fmtOpts);
    const input = inputRef.current;
    if (isFocusedRef.current && input && display !== buffer.display) {
      const beforeCount = countAnchored(
        buffer.display,
        buffer.display.length,
        buffer.format.thousandsSeparator,
      );
      const afterCount = countAnchored(
        display,
        display.length,
        thousandsSeparator,
      );
      const mapCursor = (position: number) =>
        findCursorAt(
          display,
          afterCount -
            beforeCount +
            countAnchored(
              buffer.display,
              position,
              buffer.format.thousandsSeparator,
            ),
          thousandsSeparator,
        );
      pendingCursorRef.current = {
        display,
        start: mapCursor(input.selectionStart ?? buffer.display.length),
        end: mapCursor(input.selectionEnd ?? buffer.display.length),
      };
    }
    setBuffer({ display, format: fmtOpts, isPercentage });
  }, [
    buffer,
    fmtOpts,
    isPercentage,
    isValueControlled,
    value,
    thousandsSeparator,
  ]);

  // External value sync (controlled, not focused).
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentional — only react to external value changes
  useEffect(() => {
    if (!isValueControlled) return;
    if (isFocusedRef.current) return;
    const display = canonicalToDisplay(value ?? '');
    if (displayBuffer !== display) setDisplayBuffer(display);
  }, [value, isValueControlled]);

  useEffect(() => {
    if (isValueControlled) return;
    const form = inputRef.current?.form;
    const reset = (event: Event) => {
      queueMicrotask(() => {
        if (event.defaultPrevented) return;
        pendingCursorRef.current = null;
        const initial = defaultValue ?? '';
        setBuffer({
          display: format(isPercentage ? toPercent(initial) : initial, fmtOpts),
          format: fmtOpts,
          isPercentage,
        });
      });
    };
    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  }, [defaultValue, fmtOpts, isPercentage, isValueControlled]);

  // Apply pending cursor after buffer commit.
  useLayoutEffect(() => {
    const pending = pendingCursorRef.current;
    if (pending?.display !== displayBuffer) return;
    inputRef.current?.setSelectionRange(pending.start, pending.end);
    pendingCursorRef.current = null;
  }, [displayBuffer]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    const raw = e.target.value;
    const cursor = e.target.selectionStart ?? raw.length;
    let canonical = parse(raw, fmtOpts);
    canonical = stripDisallowedSign(canonical, allowNegative);
    canonical = truncateDecimals(canonical, decimalPlaces);
    if (!isValidCanonical(canonical)) return;
    const newDisplay = format(canonical, fmtOpts);
    const cursorPosition = reposition({
      before: raw,
      beforeCursor: cursor,
      after: newDisplay,
      thousandsSeparator,
    });
    pendingCursorRef.current = {
      display: newDisplay,
      start: cursorPosition,
      end: cursorPosition,
    };
    setDisplayBuffer(newDisplay);
    const actual = isPercentage ? fromPercent(canonical) : canonical;
    onChange?.(actual);
  };

  // Blur and Enter turn the edit into the padded, clamped committed value.
  const commit = () => {
    const raw = isValueControlled
      ? canonicalToDisplay(value ?? '')
      : (inputRef.current?.value ?? displayBuffer);
    // decimalPlaces may have been lowered since the value was set.
    let canonical = truncateDecimals(parse(raw, fmtOpts), decimalPlaces);
    canonical = padOnBlur(canonical, decimalPlaces, padMode);
    const beforeClamp = isPercentage ? fromPercent(canonical) : canonical;
    const bounded = clampToRange(beforeClamp, min, max);
    const actual =
      !isPercentage && decimalPlaces > 0 && bounded !== beforeClamp
        ? padOnBlur(bounded, decimalPlaces, padMode)
        : bounded;
    const canonicalAfter = isPercentage ? toPercent(actual) : actual;
    const newDisplay = format(canonicalAfter, fmtOpts);
    setDisplayBuffer(newDisplay);
    return actual;
  };

  const handleBlur = () => {
    isFocusedRef.current = false;
    if (disabled) return;
    const previous = isValueControlled ? (value ?? '') : derivedActual;
    const actual = commit();
    if (actual !== previous) onChange?.(actual);
    onBlur?.(actual);
  };

  const handleFocus = () => {
    if (disabled) return;
    isFocusedRef.current = true;
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (disabled || e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') {
      // Commit before an Enter-triggered form submission reads the value.
      const previous = isValueControlled ? (value ?? '') : derivedActual;
      const actual = commit();
      if (actual !== previous) onChange?.(actual);
      return;
    }
    if (e.key !== 'Backspace') return;
    const el = inputRef.current;
    if (!el) return;
    const cursor = el.selectionStart ?? 0;
    if (
      cursor > 0 &&
      el.selectionEnd === cursor &&
      isThousandSepBeforeCursor(displayBuffer, cursor, thousandsSeparator)
    ) {
      const beforeSeparator = cursor - thousandsSeparator.length;
      el.setSelectionRange(beforeSeparator, beforeSeparator);
    }
  };

  const derivedActual = useMemo(() => {
    const canonical = parse(buffer.display, buffer.format);
    return buffer.isPercentage ? fromPercent(canonical) : canonical;
  }, [buffer]);

  return {
    inputProps: {
      value: displayBuffer,
      disabled,
      onChange: handleChange,
      onBlur: handleBlur,
      onFocus: handleFocus,
      onKeyDown: handleKeyDown,
      ref: inputRef,
      inputMode: decimalPlaces > 0 ? 'decimal' : 'numeric',
    },
    value: derivedActual,
    displayValue: displayBuffer,
  };
}
