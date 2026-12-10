import {
  type AriaAttributes,
  type CSSProperties,
  type ForwardedRef,
  forwardRef,
  type ReactNode,
  type Ref,
  useMemo,
} from 'react';
import {
  type UseNumberInputOptions,
  useNumberInput,
} from '../../number-input/use-number-input';
import type { TaoStatus, TaoVariant } from '../../provider/tao-context';
import type { TaoSize } from '../../provider/tao-provider';
import { mergeRefs } from '../../utils/refs';
import type { SemanticClassNames, SemanticStyles } from '../../utils/semantic';
import {
  BaseInput as Input,
  type InputSemanticPart,
} from '../input/base-input';

// InputNumber — the batteries-included numeric field (antd naming). It composes
// the headless number logic (useNumberInput: formatting, thousands grouping,
// caret repositioning) with the Input surface (themed box, size / variant /
// error, prefix / suffix, TaoProvider config). Value is a canonical string
// (grouping is display-only), so precision is never lost to a JS number.
//
// Reach for the lower layers when you need full control of the markup:
//   • <HeadlessInputNumber> — same logic, unstyled span (bring your own box)
//   • useNumberInput() — the raw hook, wire it into any element yourself
export type InputNumberSemanticPart = Extract<
  InputSemanticPart,
  'root' | 'input' | 'prefix' | 'suffix'
>;

export interface InputNumberProps
  extends UseNumberInputOptions,
    Pick<
      AriaAttributes,
      | 'aria-label'
      | 'aria-labelledby'
      | 'aria-describedby'
      | 'aria-errormessage'
      | 'aria-invalid'
      | 'aria-required'
    > {
  prefix?: ReactNode;
  suffix?: ReactNode;
  size?: TaoSize;
  variant?: TaoVariant;
  error?: boolean;
  status?: TaoStatus;
  ref?: Ref<HTMLInputElement>;
  disabled?: boolean;
  placeholder?: string;
  id?: string;
  name?: string;
  className?: string;
  style?: CSSProperties;
  classNames?: SemanticClassNames<InputNumberSemanticPart>;
  styles?: SemanticStyles<InputNumberSemanticPart>;
}

export const InputNumber = forwardRef(function InputNumber(
  {
    prefix,
    suffix,
    size,
    variant,
    error,
    status,
    disabled,
    placeholder,
    id,
    name,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
    'aria-errormessage': ariaErrorMessage,
    'aria-invalid': ariaInvalid,
    'aria-required': ariaRequired,
    className,
    style,
    classNames,
    styles,
    ...hookOptions
  }: InputNumberProps,
  forwardedRef: ForwardedRef<HTMLInputElement>,
) {
  const { inputProps } = useNumberInput({ ...hookOptions, disabled });
  const { ref, ...inputRest } = inputProps;
  const mergedRef = useMemo(
    () => mergeRefs(ref, forwardedRef),
    [ref, forwardedRef],
  );
  return (
    <Input
      ref={mergedRef}
      prefix={prefix}
      suffix={suffix}
      size={size}
      variant={variant}
      error={error}
      status={status}
      disabled={disabled}
      placeholder={placeholder}
      id={id}
      name={name}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      aria-errormessage={ariaErrorMessage}
      aria-invalid={status === 'error' || error ? true : ariaInvalid}
      aria-required={ariaRequired}
      className={className}
      style={style}
      classNames={classNames}
      styles={styles}
      {...inputRest}
    />
  );
});
