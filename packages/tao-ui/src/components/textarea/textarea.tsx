import {
  type ForwardedRef,
  forwardRef,
  type Ref,
  type TextareaHTMLAttributes,
  useLayoutEffect,
  useRef,
} from 'react';
import { type TaoStatus, useTaoConfig } from '../../provider/tao-context';
import type { TaoSize } from '../../provider/tao-provider';
import {
  cx,
  type SemanticClassNames,
  type SemanticStyles,
} from '../../utils/semantic';
import {
  InputClear,
  type InputFocusOptions,
  type InputSemanticValue,
  type InputVariant,
  type TextControlProps,
  useTextControl,
  useTextControlRef,
} from '../input/input-shared';
import { useTextareaAutoSize } from './use-textarea-auto-size';
import '../../theme/control.css';
import './textarea.css';

export type TextareaSemanticPart = 'root' | 'textarea' | 'clear' | 'count';
export type TextareaRef = HTMLTextAreaElement & {
  textArea: HTMLTextAreaElement;
  nativeElement: HTMLDivElement;
  focus: (options?: InputFocusOptions) => void;
};

export interface AutoSizeOptions {
  minRows?: number;
  maxRows?: number;
}

export interface TextareaProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'size'>,
    TextControlProps<HTMLTextAreaElement> {
  size?: TaoSize;
  variant?: InputVariant;
  error?: boolean;
  status?: TaoStatus;
  ref?: Ref<HTMLTextAreaElement>;
  /** Auto-grow height to fit content. `true` grows freely; pass min/max rows to clamp. */
  autoSize?: boolean | AutoSizeOptions;
  classNames?: InputSemanticValue<
    SemanticClassNames<TextareaSemanticPart>,
    TextareaProps
  >;
  styles?: InputSemanticValue<
    SemanticStyles<TextareaSemanticPart>,
    TextareaProps
  >;
}

export const Textarea = forwardRef(function Textarea(
  props: TextareaProps,
  ref: ForwardedRef<HTMLTextAreaElement>,
) {
  const {
    size,
    variant,
    error,
    status,
    disabled,
    autoSize,
    className,
    style,
    classNames: customClassNames,
    styles: customStyles,
    allowClear,
    onClear,
    count,
    showCount,
    onPressEnter,
    onKeyDown,
    onCompositionStart,
    onCompositionEnd,
    value,
    defaultValue,
    onChange,
    ...rest
  } = props;
  const classNames =
    typeof customClassNames === 'function'
      ? customClassNames({ props })
      : customClassNames;
  const styles =
    typeof customStyles === 'function' ? customStyles({ props }) : customStyles;
  const ctx = useTaoConfig();
  const resolvedSize = size ?? ctx.size;
  const resolvedVariant = variant ?? ctx.variant;
  const resolvedDisabled = disabled ?? ctx.disabled;
  const innerRef = useRef<HTMLTextAreaElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const field = useTextControl(props, innerRef);
  const hasCount = field.counter != null;
  useTextControlRef(ref, innerRef, rootRef);
  const measuredStyle = useTextareaAutoSize(innerRef, autoSize, field.value);

  useLayoutEffect(() => {
    if (!hasCount) return;
    const count = countRef.current;
    const root = rootRef.current;
    if (!count || !root) return;
    const update = () => {
      root.style.setProperty(
        '--tao-textarea-count-width',
        `${count.offsetWidth}px`,
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(count);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--tao-textarea-count-width');
    };
  }, [hasCount]);

  return (
    <div
      ref={rootRef}
      className={cx(classNames?.root, className)}
      style={{ ...styles?.root, ...style }}
      data-tao-control=""
      data-tao-textarea=""
      data-tao-size={resolvedSize}
      data-tao-variant={resolvedVariant}
      data-tao-error={status === 'error' || error || undefined}
      data-tao-warning={status === 'warning' || undefined}
      data-disabled={resolvedDisabled || undefined}
    >
      <textarea
        {...rest}
        value={field.value}
        ref={innerRef}
        className={classNames?.textarea}
        style={
          autoSize
            ? { ...styles?.textarea, ...measuredStyle }
            : styles?.textarea
        }
        disabled={resolvedDisabled}
        aria-invalid={status === 'error' || error ? true : rest['aria-invalid']}
        data-tao-autosize={autoSize ? '' : undefined}
        onChange={field.change}
        onBlur={field.blur}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (
            event.key === 'Enter' &&
            !event.defaultPrevented &&
            !field.composing.current &&
            !event.nativeEvent.isComposing &&
            event.keyCode !== 229
          )
            onPressEnter?.(event);
        }}
        onCompositionStart={(event) => {
          field.composing.current = true;
          onCompositionStart?.(event);
        }}
        onCompositionEnd={(event) => {
          field.endComposition(event);
          onCompositionEnd?.(event);
        }}
      />
      {allowClear && field.value && !resolvedDisabled && !rest.readOnly && (
        <InputClear
          config={allowClear}
          onClick={field.clear}
          className={classNames?.clear}
          style={styles?.clear}
        />
      )}
      {hasCount && (
        <span
          ref={countRef}
          data-tao-input-count=""
          data-tao-exceeded={field.exceeded || undefined}
          className={classNames?.count}
          style={styles?.count}
        >
          {field.counter}
        </span>
      )}
    </div>
  );
});
