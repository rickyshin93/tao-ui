import {
  type AriaAttributes,
  type ChangeEvent,
  createContext,
  type FocusEventHandler,
  type ForwardedRef,
  forwardRef,
  type ReactNode,
  type Ref,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTaoConfig } from '../../provider/tao-context';
import type { TaoSize } from '../../provider/tao-provider';
import { useIsomorphicLayoutEffect as useLayoutEffect } from '../../utils/rc-compat';
import { mergeRefs } from '../../utils/refs';
import {
  cx,
  type SemanticClassNames,
  type SemanticStyles,
} from '../../utils/semantic';
import { useFormLayout } from '../form/form-context';
import './radio.css';

export type RadioSemanticPart = 'root' | 'indicator' | 'label';

// ---- Group Context ----

interface RadioGroupContextValue {
  name?: string;
  value?: string;
  disabled: boolean;
  required: boolean;
  size: TaoSize;
  onChange: (value: string) => void;
}

const RadioGroupContext = createContext<RadioGroupContextValue | null>(null);

// ---- Radio ----

export interface RadioProps
  extends Pick<
    AriaAttributes,
    | 'aria-label'
    | 'aria-labelledby'
    | 'aria-describedby'
    | 'aria-errormessage'
    | 'aria-invalid'
    | 'aria-required'
  > {
  id?: string;
  value?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  disabled?: boolean;
  required?: boolean;
  onChange?: (e: ChangeEvent<HTMLInputElement>) => void;
  children?: ReactNode;
  name?: string;
  classNames?: SemanticClassNames<RadioSemanticPart>;
  styles?: SemanticStyles<RadioSemanticPart>;
  ref?: Ref<HTMLInputElement>;
}

export const Radio = forwardRef(function Radio(
  props: RadioProps,
  ref: ForwardedRef<HTMLInputElement>,
) {
  const {
    value,
    checked,
    defaultChecked,
    disabled,
    required,
    'aria-required': ariaRequired,
    onChange,
    children,
    name,
    classNames,
    styles,
    ...ariaProps
  } = props;
  const ctx = useTaoConfig();
  const groupCtx = useContext(RadioGroupContext);
  // A tao Form validates on submit itself; native required would block it.
  const inForm = useFormLayout().form != null;

  const resolvedDisabled =
    disabled ?? groupCtx?.disabled ?? ctx.disabled ?? false;
  const grouped = groupCtx != null && value != null;
  const resolvedChecked = grouped
    ? groupCtx.value === value
    : 'checked' in props
      ? (checked ?? false)
      : undefined;
  const inputRef = useRef<HTMLInputElement>(null);
  const mergedRef = useMemo(() => mergeRefs(inputRef, ref), [ref]);
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!grouped && input?.form && resolvedChecked !== undefined) {
      input.defaultChecked = resolvedChecked;
    }
  }, [grouped, resolvedChecked]);
  const resolvedName = grouped ? (groupCtx.name ?? name) : name;

  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      onChange?.(e);
      if (!e.defaultPrevented && grouped) groupCtx.onChange(value);
    },
    [groupCtx, grouped, value, onChange],
  );

  return (
    <label
      data-tao-radio-wrapper=""
      data-tao-disabled={resolvedDisabled || undefined}
      data-tao-size={groupCtx?.size ?? ctx.size}
      className={cx(classNames?.root)}
      style={styles?.root}
    >
      <span data-tao-radio-control="">
        <input
          {...ariaProps}
          required={
            required ??
            (!inForm &&
              (ariaRequired === undefined
                ? grouped && groupCtx.required
                : ariaRequired === true || ariaRequired === 'true'))
          }
          ref={mergedRef}
          type="radio"
          name={resolvedName}
          value={value}
          checked={resolvedChecked}
          defaultChecked={
            resolvedChecked === undefined ? defaultChecked : undefined
          }
          disabled={resolvedDisabled}
          onChange={handleChange}
          data-tao-radio-input=""
        />
        <span
          data-tao-radio=""
          data-tao-checked={resolvedChecked || undefined}
          className={cx(classNames?.indicator)}
          style={styles?.indicator}
        />
      </span>
      {children != null && (
        <span
          data-tao-radio-label=""
          className={cx(classNames?.label)}
          style={styles?.label}
        >
          {children}
        </span>
      )}
    </label>
  );
});

// ---- RadioGroup ----

export type RadioOptionType =
  | { label: ReactNode; value: string; disabled?: boolean }
  | string;

export interface RadioGroupProps
  extends Pick<
    AriaAttributes,
    | 'aria-label'
    | 'aria-labelledby'
    | 'aria-describedby'
    | 'aria-errormessage'
    | 'aria-invalid'
    | 'aria-required'
  > {
  id?: string;
  options?: RadioOptionType[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Fires when focus leaves any radio in the group (Form validateTrigger). */
  onBlur?: FocusEventHandler<HTMLDivElement>;
  disabled?: boolean;
  size?: TaoSize;
  direction?: 'horizontal' | 'vertical';
  /** Native group name; generated when omitted to isolate keyboard navigation. */
  name?: string;
  children?: ReactNode;
}

export function RadioGroup(props: RadioGroupProps) {
  const generatedName = useId();
  const {
    options,
    value,
    defaultValue,
    onChange,
    onBlur,
    disabled,
    size,
    direction = 'horizontal',
    name,
    children,
    id,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
    'aria-errormessage': ariaErrorMessage,
    'aria-invalid': ariaInvalid,
    'aria-required': ariaRequired,
  } = props;
  const ctx = useTaoConfig();
  const resolvedDisabled = disabled ?? ctx.disabled ?? false;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const isControlled = 'value' in props;
  const resolvedValue = isControlled ? value : internalValue;
  const root = useRef<HTMLDivElement>(null);
  const groupName = name ?? generatedName;
  useLayoutEffect(() => {
    const container = root.current;
    if (!container?.closest('form')) return;
    // For controlled radios, only a current (:checked) or reset ([checked])
    // selection can differ. Uncontrolled defaults can target an unselected radio.
    const radios = container.querySelectorAll<HTMLInputElement>(
      isControlled
        ? '[data-tao-radio-input]:is(:checked, [checked])'
        : '[data-tao-radio-input]',
    );
    for (const radio of radios) {
      if (radio.name === groupName) {
        const resetChecked = isControlled
          ? radio.checked
          : radio.value === defaultValue;
        if (radio.defaultChecked !== resetChecked) {
          radio.defaultChecked = resetChecked;
        }
      }
    }
  });
  useEffect(() => {
    if (isControlled) return;
    const form = root.current?.closest('form');
    const reset = (event: Event) => {
      queueMicrotask(() => {
        if (!event.defaultPrevented) setInternalValue(defaultValue);
      });
    };
    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  }, [isControlled, defaultValue]);

  const handleChange = useCallback(
    (itemValue: string) => {
      if (!isControlled) setInternalValue(itemValue);
      onChange?.(itemValue);
    },
    [onChange, isControlled],
  );

  const groupCtxValue: RadioGroupContextValue = {
    name: groupName,
    value: resolvedValue,
    disabled: resolvedDisabled,
    required: ariaRequired === true || ariaRequired === 'true',
    size: size ?? ctx.size,
    onChange: handleChange,
  };

  const normalizedOptions = options?.map((opt) =>
    typeof opt === 'string' ? { label: opt, value: opt } : opt,
  );

  return (
    <RadioGroupContext.Provider value={groupCtxValue}>
      <div
        ref={root}
        data-tao-radio-group=""
        data-tao-direction={direction}
        role="radiogroup"
        id={id}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        aria-errormessage={ariaErrorMessage}
        aria-invalid={ariaInvalid}
        aria-required={ariaRequired}
        onBlur={onBlur}
      >
        {normalizedOptions
          ? normalizedOptions.map((opt) => (
              <Radio key={opt.value} value={opt.value} disabled={opt.disabled}>
                {opt.label}
              </Radio>
            ))
          : children}
      </div>
    </RadioGroupContext.Provider>
  );
}
