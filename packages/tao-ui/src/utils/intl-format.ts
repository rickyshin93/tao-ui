const MAX_FORMATTER_CACHE = 64;
const numberFormatCache = new Map<string, Intl.NumberFormat>();
const percentFormatCache = new Map<string, Intl.NumberFormat>();

function getCached(
  cache: Map<string, Intl.NumberFormat>,
  key: string,
  create: () => Intl.NumberFormat,
): Intl.NumberFormat {
  let formatter = cache.get(key);
  if (!formatter) {
    if (cache.size >= MAX_FORMATTER_CACHE) cache.clear();
    formatter = create();
    cache.set(key, formatter);
  }
  return formatter;
}

export function formatLocaleNumber(
  value: number,
  locale: string | undefined,
): string {
  const tag = locale ?? 'en-US';
  return getCached(
    numberFormatCache,
    tag,
    () => new Intl.NumberFormat(tag),
  ).format(value);
}

export function formatLocalePercent(
  ratio: number,
  locale: string | undefined,
  maximumFractionDigits?: number,
): string {
  const tag = locale ?? 'en-US';
  const key =
    maximumFractionDigits === undefined
      ? tag
      : `${tag}\0${maximumFractionDigits}`;
  return getCached(
    percentFormatCache,
    key,
    () =>
      new Intl.NumberFormat(
        tag,
        maximumFractionDigits === undefined
          ? { style: 'percent' }
          : { style: 'percent', maximumFractionDigits },
      ),
  ).format(ratio);
}
