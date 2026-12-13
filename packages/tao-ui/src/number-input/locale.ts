/** Formatting metadata only: numeric values remain exact decimal strings. */
export interface NumberFormatOptions {
  decimalSeparator: string;
  thousandsSeparator: string;
  digits?: readonly string[];
  primaryGrouping?: number;
  secondaryGrouping?: number;
  minimumGrouping?: number;
  minusSign?: string;
  allowAsciiDecimal?: boolean;
}

interface CachedLocaleBase {
  decimalSeparator: string;
  thousandsSeparator: string;
  digits: readonly string[];
  asciiDigits: boolean;
  primaryGrouping: number;
  secondaryGrouping: number;
  minimumGrouping: number;
  minusSign: string;
  defaultWithLocale: NumberFormatOptions;
  defaultWithoutLocale: NumberFormatOptions;
}

const MAX_LOCALE_CACHE = 64;
const localeBaseCache = new Map<string, CachedLocaleBase>();

function getLocaleBase(tag: string): CachedLocaleBase {
  let cached = localeBaseCache.get(tag);
  if (cached) return cached;
  if (localeBaseCache.size >= MAX_LOCALE_CACHE) localeBaseCache.clear();
  const formatter = new Intl.NumberFormat(tag);
  const parts = formatter.formatToParts(1234567890123);
  const groups = parts.filter((part) => part.type === 'integer');
  const primaryGrouping = Array.from(groups.at(-1)!.value).length;
  const secondaryGrouping = Array.from(
    (groups.at(-2) ?? groups[0]).value,
  ).length;
  const decimalSeparator = formatter
    .formatToParts(1.1)
    .find((part) => part.type === 'decimal')!.value;
  const thousandsSeparator = parts.find((part) => part.type === 'group')!.value;
  const digitFormatter = new Intl.NumberFormat(tag, { useGrouping: false });
  const digits = Array.from({ length: 10 }, (_, digit) =>
    digitFormatter.format(digit),
  );
  const asciiDigits = digits.every((char, digit) => char === String(digit));
  const minimumGrouping = formatter
    .formatToParts(1000)
    .some((part) => part.type === 'group')
    ? 4
    : 5;
  const minusSign = formatter
    .formatToParts(-1)
    .find((part) => part.type === 'minusSign')!.value;
  const shared = {
    decimalSeparator,
    thousandsSeparator,
    digits,
    primaryGrouping,
    secondaryGrouping,
    minimumGrouping,
    minusSign,
  };
  cached = {
    ...shared,
    asciiDigits,
    defaultWithLocale: { ...shared, allowAsciiDecimal: true },
    defaultWithoutLocale: { ...shared, allowAsciiDecimal: false },
  };
  localeBaseCache.set(tag, cached);
  return cached;
}

export function resolveNumberFormat(
  locale: string | undefined,
  overrides: {
    decimalSeparator?: string;
    thousandsSeparator?: string;
  } = {},
): NumberFormatOptions {
  const base = getLocaleBase(locale ?? 'en-US');
  if (
    overrides.decimalSeparator === undefined &&
    overrides.thousandsSeparator === undefined
  ) {
    return locale !== undefined
      ? base.defaultWithLocale
      : base.defaultWithoutLocale;
  }
  let decimalSeparator = overrides.decimalSeparator ?? base.decimalSeparator;
  let thousandsSeparator =
    overrides.thousandsSeparator ?? base.thousandsSeparator;
  if (decimalSeparator && decimalSeparator === thousandsSeparator) {
    const other = decimalSeparator === '.' ? ',' : '.';
    if (overrides.decimalSeparator === undefined) decimalSeparator = other;
    else if (overrides.thousandsSeparator === undefined)
      thousandsSeparator = other;
    else
      throw new RangeError(
        'Decimal and thousands separators must be different',
      );
  }
  return {
    decimalSeparator,
    thousandsSeparator,
    digits: base.digits,
    primaryGrouping: base.primaryGrouping,
    secondaryGrouping: base.secondaryGrouping,
    minimumGrouping: base.minimumGrouping,
    minusSign: base.minusSign,
    allowAsciiDecimal:
      locale !== undefined && overrides.decimalSeparator === undefined,
  };
}

export function localizeDigits(
  value: string,
  options: NumberFormatOptions,
): string {
  return options.digits
    ? value.replace(/\d/g, (digit) => options.digits![Number(digit)]!)
    : value;
}

function isAsciiDigits(digits: readonly string[]): boolean {
  if (digits.length !== 10) return false;
  for (let i = 0; i < 10; i += 1) {
    if (digits[i] !== String(i)) return false;
  }
  return true;
}

/** Normalize only digits; date/time parsers retain their own punctuation grammar. */
export function normalizeDigits(
  value: string,
  options: Pick<NumberFormatOptions, 'digits'>,
): string {
  const digits = options.digits;
  if (!digits || isAsciiDigits(digits)) return value;
  return value.replace(/[^\d]/gu, (character) => {
    const digit = digits.indexOf(character);
    return digit === -1 ? character : String(digit);
  });
}

export function groupInteger(
  value: string,
  options: NumberFormatOptions,
): string {
  if (
    !options.thousandsSeparator ||
    value.length < (options.minimumGrouping ?? 4)
  ) {
    return value;
  }
  const groups: string[] = [];
  let end = value.length;
  let size = options.primaryGrouping ?? 3;
  while (end > 0) {
    groups.unshift(value.slice(Math.max(0, end - size), end));
    end -= size;
    size = options.secondaryGrouping ?? 3;
  }
  return groups.join(options.thousandsSeparator);
}
