export type PadDecimalsOnBlur = 'never' | 'always' | 'whenHasDecimal';

export interface FormatOptions {
  decimalSeparator: '.' | ',';
  /** Non-numeric grouping text. Use an empty string to disable grouping. */
  thousandsSeparator: string;
}
