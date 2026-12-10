import type { ValidateMessages } from '../components/form/form-types';
import type { BuiltinTaoLocale } from './types';

export function createItemCount(
  locale: string,
  forms: Partial<Record<Intl.LDMLPluralRule, string>> & { other: string },
): (count: number) => string {
  let rules: Intl.PluralRules | undefined;
  let number: Intl.NumberFormat | undefined;
  return (count) => {
    rules ??= new Intl.PluralRules(locale);
    number ??= new Intl.NumberFormat(locale, { useGrouping: false });
    return (forms[rules.select(count)] ?? forms.other).replace(
      '#',
      number.format(count),
    );
  };
}

type LocaleDefinition = Omit<BuiltinTaoLocale, 'monthTitle' | 'calendarTitle'>;

export function createLocale(definition: LocaleDefinition): BuiltinTaoLocale {
  const { numberLocale } = definition;
  const title = (month: 'short' | 'long') => {
    let formatter: Intl.DateTimeFormat | undefined;
    return (monthIndex: number, year: number) => {
      formatter ??= new Intl.DateTimeFormat(numberLocale, {
        year: 'numeric',
        month,
        calendar: 'gregory',
        timeZone: 'UTC',
      });
      const date = new Date(0);
      date.setUTCFullYear(year, monthIndex, 1);
      return formatter.format(date);
    };
  };
  // Locales without dedicated picker labels reuse their column names.
  const picker = definition.pickerLocale;
  return {
    ...definition,
    pickerLocale: {
      ...picker,
      hourSelect: picker.hourSelect ?? definition.hour,
      minuteSelect: picker.minuteSelect ?? definition.minute,
      secondSelect: picker.secondSelect ?? definition.second,
      millisecondSelect:
        picker.millisecondSelect ?? definition.messages.millisecond,
      meridiemSelect: picker.meridiemSelect ?? definition.messages.meridiem,
    },
    monthTitle: title('short'),
    calendarTitle: title('long'),
  };
}

interface FormMessages {
  default: string;
  required: string;
  enum: string;
  whitespace: string;
  invalid: string;
  dateFormat: string;
  dateParse: string;
  dateInvalid: string;
  string: { len: string; min: string; max: string; range: string };
  number: { len: string; min: string; max: string; range: string };
  array: { len: string; min: string; max: string; range: string };
  pattern: string;
  typeNames: Record<keyof NonNullable<ValidateMessages['types']>, string>;
}

/** Expand translated type names once; rc-form substitutes field values at validation time. */
export function createFormMessages(text: FormMessages): ValidateMessages {
  return {
    default: text.default,
    required: text.required,
    enum: text.enum,
    whitespace: text.whitespace,
    date: {
      format: text.dateFormat,
      parse: text.dateParse,
      invalid: text.dateInvalid,
    },
    types: Object.fromEntries(
      Object.entries(text.typeNames).map(([type, name]) => [
        type,
        text.invalid.replace(`\${type}`, name),
      ]),
    ),
    string: text.string,
    number: text.number,
    array: text.array,
    pattern: { mismatch: text.pattern },
  };
}
