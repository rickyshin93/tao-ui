import * as Popover from '@radix-ui/react-popover';
import {
  type AriaAttributes,
  type ChangeEvent,
  type CSSProperties,
  cloneElement,
  type FocusEvent,
  type FocusEventHandler,
  forwardRef,
  isValidElement,
  type KeyboardEvent,
  type KeyboardEventHandler,
  type MouseEvent,
  type MouseEventHandler,
  type ReactElement,
  type ReactNode,
  type Ref,
  type SyntheticEvent,
  type UIEventHandler,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { type TaoStatus, useTaoConfig } from '../../provider/tao-context';
import { TaoPortalScope } from '../../provider/tao-provider';
import { getNodeRef } from '../../utils/rc-compat';
import { mergeRefs } from '../../utils/refs';
import { cx } from '../../utils/semantic';
import { useNativeFormReset } from '../../utils/use-native-form-reset';
import { CloseIcon } from '../select/select-icons';

export type SelectEnginePart =
  | 'root'
  | 'prefix'
  | 'suffix'
  | 'input'
  | 'clear'
  | 'placeholder'
  | 'content'
  | 'item'
  | 'itemContent'
  | 'itemRemove';
export type SelectEngineSemantic<Value, Popup extends string> = Partial<
  Record<SelectEnginePart, Value>
> & {
  popup?: Partial<Record<'root' | Popup, Value>>;
};
export type SelectEngineVariant =
  | 'outlined'
  | 'filled'
  | 'borderless'
  | 'underlined';
export type SelectEnginePlacement =
  | 'bottomLeft'
  | 'bottomRight'
  | 'topLeft'
  | 'topRight';
export type SelectEngineRawValue = string | number;

export interface SelectEngineScrollConfig {
  index?: number;
  key?: SelectEngineRawValue;
  align?: 'top' | 'bottom' | 'auto';
  offset?: number;
}
export interface SelectEngineRef {
  focus: (options?: FocusOptions) => void;
  blur: () => void;
  scrollTo: (arg: number | SelectEngineScrollConfig) => void;
  nativeElement: HTMLElement;
}

export interface SelectEngineDisplayValue {
  key: SelectEngineRawValue;
  value: SelectEngineRawValue;
  label: ReactNode;
  disabled?: boolean;
}
export interface SelectEngineTagProps {
  label: ReactNode;
  value: SelectEngineRawValue;
  disabled: boolean;
  onClose: (event?: MouseEvent<HTMLElement>) => void;
  closable: boolean;
  isMaxTag: boolean;
  index: number;
}
export type SelectEngineRenderNode =
  | ReactNode
  | ((props: Record<string, unknown>) => ReactNode);

/** Trigger and popup props shared by AutoComplete, TreeSelect and Cascader. */
export interface SelectEngineBaseProps extends AriaAttributes {
  id?: string;
  className?: string;
  style?: CSSProperties;
  role?: string;
  title?: string;
  tabIndex?: number;
  autoFocus?: boolean;
  autoComplete?: string;
  placeholder?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
  maxLength?: number;
  direction?: 'ltr' | 'rtl';
  open?: boolean;
  defaultOpen?: boolean;
  onPopupVisibleChange?: (open: boolean) => void;
  notFoundContent?: ReactNode;
  allowClear?: boolean | { clearIcon?: ReactNode };
  clearIcon?: ReactNode;
  onClear?: () => void;
  prefix?: ReactNode;
  suffix?: SelectEngineRenderNode;
  suffixIcon?: SelectEngineRenderNode;
  removeIcon?: SelectEngineRenderNode;
  maxTagCount?: number | 'responsive';
  maxTagPlaceholder?:
    | ReactNode
    | ((omittedValues: SelectEngineDisplayValue[]) => ReactNode);
  maxTagTextLength?: number;
  tagRender?: (props: SelectEngineTagProps) => ReactElement;
  popupClassName?: string;
  popupStyle?: CSSProperties;
  popupMatchSelectWidth?: boolean | number;
  placement?: SelectEnginePlacement;
  getPopupContainer?: (triggerNode: HTMLElement) => HTMLElement;
  onBlur?: FocusEventHandler<HTMLElement>;
  onFocus?: FocusEventHandler<HTMLElement>;
  onKeyUp?: KeyboardEventHandler<HTMLDivElement>;
  onKeyDown?: KeyboardEventHandler<HTMLDivElement>;
  onMouseDown?: MouseEventHandler<HTMLDivElement>;
  onMouseEnter?: MouseEventHandler<HTMLDivElement>;
  onMouseLeave?: MouseEventHandler<HTMLDivElement>;
  onClick?: MouseEventHandler<HTMLDivElement>;
  onPopupScroll?: UIEventHandler<HTMLDivElement>;
  onInputKeyDown?: KeyboardEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  /** @deprecated The native popup is positioned by placement; kept for compatibility. */
  popupAlign?: unknown;
  /** @deprecated The native popup is positioned by placement; kept for compatibility. */
  builtinPlacements?: unknown;
  /** @deprecated The native popup has no transition hooks. */
  transitionName?: string;
  /** @deprecated The native popup has no transition hooks. */
  animation?: string;
  /** @deprecated The native popup has no transition hooks. */
  choiceTransitionName?: string;
  /** @deprecated The popup always uses native scrolling. */
  showScrollBar?: boolean | 'optional';
  /** @deprecated The popup opens on click, typing and arrow keys. */
  showAction?: ('focus' | 'click')[];
}

export function selectAllowClear(
  allowClear: SelectEngineBaseProps['allowClear'],
  clearIcon: ReactNode,
): false | { clearIcon: ReactNode } {
  if (!allowClear) return false;
  return {
    clearIcon: (typeof allowClear === 'object'
      ? allowClear.clearIcon
      : undefined) ??
      clearIcon ?? <CloseIcon />,
  };
}

export function renderEngineNode(
  node: SelectEngineRenderNode | undefined,
  props: Record<string, unknown> = {},
): ReactNode {
  return typeof node === 'function' ? node(props) : node;
}

export function resolveSemantic<T, P>(
  value: T | ((info: { props: P }) => T) | undefined,
  props: P,
): T | undefined {
  return typeof value === 'function'
    ? (value as (info: { props: P }) => T)({ props })
    : value;
}

export function isComposingKey(event: KeyboardEvent): boolean {
  return event.nativeEvent.isComposing || event.keyCode === 229;
}

const PLACEMENT: Record<
  SelectEnginePlacement,
  { side: 'top' | 'bottom'; align: 'start' | 'end' }
> = {
  bottomLeft: { side: 'bottom', align: 'start' },
  bottomRight: { side: 'bottom', align: 'end' },
  topLeft: { side: 'top', align: 'start' },
  topRight: { side: 'top', align: 'end' },
};

type DataAttributes = Record<`data-${string}`, string | boolean | undefined>;

export interface SelectEngineProps {
  base: SelectEngineBaseProps;
  rootAttributes: DataAttributes;
  size: string;
  variant: string;
  status?: TaoStatus;
  disabled: boolean;
  direction: 'ltr' | 'rtl';
  classNames?: SelectEngineSemantic<string, string>;
  styles?: SelectEngineSemantic<CSSProperties, string>;
  /** combobox: the input text is the value; single/multiple render values. */
  mode: 'combobox' | 'single' | 'multiple';
  values: SelectEngineDisplayValue[];
  showSearch: boolean;
  searchValue: string;
  onSearchChange: (text: string, composing: boolean) => void;
  open: boolean;
  pendingOpen?: boolean;
  onOpenChange: (open: boolean) => void;
  /** Popup keyboard handling; runs after the public input/root handlers. */
  onNavigate?: (event: KeyboardEvent<HTMLElement>) => void;
  activeDescendantId?: string;
  popupId: string;
  popupRole: 'listbox' | 'tree' | 'dialog';
  onRemove?: (value: SelectEngineDisplayValue) => void;
  clear: false | { clearIcon: ReactNode };
  onClear: () => void;
  onFormReset: () => void;
  suffix: ReactNode;
  popup: ReactNode;
  popupAttributes?: DataAttributes;
  /** AutoComplete's custom input element. */
  customInput?: ReactElement;
  /** Cascader's custom trigger; replaces the whole selector. */
  trigger?: ReactElement;
  /** Exposes popup scrolling to the component's ref. */
  scrollTo?: SelectEngineRef['scrollTo'];
}

type InputProps = Record<string, unknown> & {
  onClick?: (event: MouseEvent<HTMLDivElement>) => void;
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  onKeyUp?: KeyboardEventHandler<HTMLDivElement>;
  onCompositionStart?: (event: SyntheticEvent) => void;
  onCompositionEnd?: (event: SyntheticEvent) => void;
  onFocus?: FocusEventHandler<HTMLElement>;
  onBlur?: FocusEventHandler<HTMLElement>;
};

export const SelectEngine = forwardRef(function SelectEngine(
  props: SelectEngineProps,
  ref: Ref<SelectEngineRef>,
) {
  const {
    base,
    rootAttributes,
    size,
    variant,
    status,
    disabled,
    direction,
    classNames,
    styles,
    mode,
    values,
    showSearch,
    searchValue,
    onSearchChange,
    open,
    pendingOpen,
    onOpenChange,
    onNavigate,
    activeDescendantId,
    popupId,
    popupRole,
    onRemove,
    clear,
    onClear,
    suffix,
    popup,
    popupAttributes,
    customInput,
    trigger,
    scrollTo,
  } = props;
  const { locale } = useTaoConfig();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const composingRef = useRef(false);
  useNativeFormReset(
    () => {
      const input = inputRef.current;
      return input && 'form' in input
        ? input.form
        : rootRef.current?.closest('form');
    },
    () => {
      composingRef.current = false;
      props.onFormReset();
    },
  );
  const [container, setContainer] = useState<HTMLElement>();
  const { getPopupContainer } = base;
  // Resolve user DOM callbacks after commit; the compiled build caches render-time reads.
  useLayoutEffect(() => {
    setContainer(
      getPopupContainer && rootRef.current
        ? getPopupContainer(rootRef.current)
        : undefined,
    );
  }, [getPopupContainer]);

  useImperativeHandle(
    ref,
    () => ({
      focus: (options) => inputRef.current?.focus(options),
      blur: () => inputRef.current?.blur(),
      scrollTo: (arg) => {
        if (scrollTo) scrollTo(arg);
        else if (typeof arg === 'number' && popupRef.current)
          popupRef.current.scrollTop = arg;
      },
      get nativeElement() {
        return rootRef.current as HTMLElement;
      },
    }),
    [scrollTo],
  );

  const multiple = mode === 'multiple';
  const custom = !!customInput;
  const own = isValidElement<InputProps>(customInput)
    ? customInput.props
    : undefined;
  const inputValue =
    mode === 'combobox' ? searchValue : showSearch ? searchValue : '';
  const hasValue = mode === 'combobox' ? !!searchValue : values.length > 0;
  const showClear =
    !!clear &&
    !disabled &&
    (multiple
      ? !!searchValue || values.some((item) => !item.disabled)
      : hasValue);

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (disabled || own?.readOnly) return;
    base.onInputKeyDown?.(event);
    if (composingRef.current || isComposingKey(event)) {
      // Leave IME confirmation to the browser.
      if (event.key === 'Enter') event.stopPropagation();
      return;
    }
    if (event.defaultPrevented) return;
    // The open popup's dismissable layer owns Escape.
    if (event.key === 'Escape') {
      if (pendingOpen) onOpenChange(false);
      return;
    }
    if (event.key === 'Tab') {
      if (open || pendingOpen) onOpenChange(false);
      return;
    }
    if (event.key === 'Backspace' && multiple && !searchValue) {
      const last = [...values].reverse().find((value) => !value.disabled);
      if (last) onRemove?.(last);
      return;
    }
    if (
      !open &&
      (event.key === 'ArrowDown' ||
        event.key === 'ArrowUp' ||
        (event.key === 'Enter' && mode !== 'combobox'))
    ) {
      event.preventDefault();
      onOpenChange(true);
      return;
    }
    if (open) onNavigate?.(event);
  };

  const inputProps: InputProps = {
    id: own?.id ?? base.id,
    role: 'combobox',
    autoComplete: base.autoComplete ?? own?.autoComplete ?? 'off',
    autoFocus: base.autoFocus ?? own?.autoFocus,
    disabled,
    readOnly: mode !== 'combobox' && !showSearch ? true : own?.readOnly,
    maxLength: base.maxLength ?? own?.maxLength,
    tabIndex: base.tabIndex ?? own?.tabIndex,
    value: inputValue,
    'aria-expanded': open,
    'aria-haspopup': popupRole,
    'aria-autocomplete': 'list',
    'aria-controls': open ? popupId : undefined,
    'aria-owns': open ? popupId : undefined,
    'aria-activedescendant': open ? activeDescendantId : undefined,
    'aria-invalid':
      status === 'error'
        ? true
        : (base['aria-invalid'] ?? own?.['aria-invalid']),
    'aria-label': own?.['aria-label'] ?? base['aria-label'],
    'aria-labelledby': base['aria-labelledby'] ?? own?.['aria-labelledby'],
    'aria-describedby': base['aria-describedby'] ?? own?.['aria-describedby'],
    'aria-errormessage':
      base['aria-errormessage'] ?? own?.['aria-errormessage'],
    'aria-required': base['aria-required'] ?? own?.['aria-required'],
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      onSearchChange(event.target.value, composingRef.current);
      if (!open) onOpenChange(true);
    },
    onKeyDown: handleKeyDown,
    onCompositionStart: () => {
      composingRef.current = true;
    },
    onCompositionEnd: (event: SyntheticEvent) => {
      composingRef.current = false;
      onSearchChange((event.target as HTMLInputElement).value, false);
    },
  };

  let input: ReactElement;
  if (customInput && own) {
    const composed: InputProps = { ...inputProps };
    for (const name of [
      'onChange',
      'onKeyDown',
      'onCompositionStart',
      'onCompositionEnd',
    ] as const) {
      const ours = inputProps[name] as ((event: never) => void) | undefined;
      const theirs = own[name] as ((event: never) => void) | undefined;
      (composed as Record<string, unknown>)[name] = (event: never) => {
        theirs?.(event);
        ours?.(event);
      };
    }
    input = cloneElement(
      customInput as ReactElement<InputProps>,
      {
        ...composed,
        ref: mergeRefs(getNodeRef(customInput) ?? undefined, inputRef),
      } as InputProps,
    );
  } else {
    input = (
      <input
        {...(inputProps as Record<string, never>)}
        ref={inputRef}
        data-tao-select-engine-input=""
        className={cx(classNames?.input)}
        style={styles?.input}
      />
    );
  }

  const tagLabel = (label: ReactNode) => {
    const max = base.maxTagTextLength;
    if (max == null || (typeof label !== 'string' && typeof label !== 'number'))
      return label;
    const text = String(label);
    return text.length > max ? `${text.slice(0, max)}...` : label;
  };

  const renderTag = (value: SelectEngineDisplayValue, index: number) => {
    const closable = !disabled && !value.disabled;
    const close = (event?: SyntheticEvent) => {
      event?.stopPropagation();
      if (closable) onRemove?.(value);
    };
    if (base.tagRender)
      return base.tagRender({
        label: tagLabel(value.label),
        value: value.value,
        disabled: !!value.disabled,
        onClose: close,
        closable,
        isMaxTag: false,
        index,
      });
    return (
      <span
        data-tao-select-engine-item=""
        data-disabled={value.disabled || undefined}
        title={typeof value.label === 'string' ? value.label : undefined}
        className={cx(classNames?.item)}
        style={styles?.item}
      >
        <span
          data-tao-select-engine-item-content=""
          className={cx(classNames?.itemContent)}
          style={styles?.itemContent}
        >
          {tagLabel(value.label)}
        </span>
        {closable && (
          // biome-ignore lint/a11y/useSemanticElements lint/a11y/useKeyWithClickEvents: nested buttons are invalid inside the select trigger; Backspace removes values.
          <span
            role="button"
            tabIndex={-1}
            aria-label={locale.remove(
              typeof value.label === 'string'
                ? value.label
                : String(value.value),
            )}
            data-tao-select-engine-item-remove=""
            className={cx(classNames?.itemRemove)}
            style={styles?.itemRemove}
            onMouseDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
            onClick={close}
          >
            {renderEngineNode(base.removeIcon) ?? <CloseIcon small />}
          </span>
        )}
      </span>
    );
  };

  const placeholder =
    !hasValue && !searchValue && base.placeholder != null ? (
      <span
        data-tao-select-engine-placeholder=""
        className={cx(classNames?.placeholder)}
        style={styles?.placeholder}
      >
        {base.placeholder}
      </span>
    ) : null;

  const single = values[0];
  const content = (
    <span
      data-tao-select-engine-content=""
      className={cx(classNames?.content)}
      style={styles?.content}
    >
      {multiple ? (
        <EngineTags
          values={values}
          maxTagCount={base.maxTagCount}
          maxTagPlaceholder={base.maxTagPlaceholder}
          renderTag={renderTag}
          classNames={classNames}
          styles={styles}
        />
      ) : null}
      {mode === 'single' && single && !searchValue ? (
        <span
          data-tao-select-engine-value=""
          title={
            typeof single.label === 'string' || typeof single.label === 'number'
              ? String(single.label)
              : undefined
          }
        >
          {single.label}
        </span>
      ) : null}
      <span
        data-tao-select-engine-search=""
        data-tao-search-value={searchValue ? '' : undefined}
      >
        {input}
        {multiple ? (
          <span data-tao-select-engine-mirror="" aria-hidden="true">
            {searchValue}&nbsp;
          </span>
        ) : null}
      </span>
      {placeholder}
    </span>
  );

  const { side, align: physicalAlign } =
    PLACEMENT[
      base.placement ?? (direction === 'rtl' ? 'bottomRight' : 'bottomLeft')
    ];
  const align =
    direction === 'rtl'
      ? physicalAlign === 'start'
        ? 'end'
        : 'start'
      : physicalAlign;
  const matchWidth = base.popupMatchSelectWidth ?? true;
  const widthStyle: CSSProperties =
    typeof matchWidth === 'number'
      ? { width: matchWidth }
      : matchWidth
        ? { width: 'var(--radix-popover-trigger-width)' }
        : { minWidth: 'var(--radix-popover-trigger-width)' };

  const focusInput = () => {
    if (document.activeElement !== inputRef.current) inputRef.current?.focus();
  };

  const closeOnBlur = (event: FocusEvent) => {
    const next = event.relatedTarget as Node | null;
    if (
      popupRole !== 'dialog' &&
      (open || pendingOpen) &&
      !rootRef.current?.contains(next) &&
      !popupRef.current?.contains(next)
    )
      onOpenChange(false);
  };

  const triggerProps = trigger?.props as InputProps | undefined;
  const anchor = trigger
    ? cloneElement(
        trigger as ReactElement<InputProps>,
        {
          ...rootAttributes,
          ref: mergeRefs(getNodeRef(trigger) ?? undefined, rootRef, inputRef),
          'aria-haspopup': popupRole,
          'aria-expanded': open,
          'aria-controls': open ? popupId : undefined,
          'aria-activedescendant': open ? activeDescendantId : undefined,
          'aria-disabled': disabled || triggerProps?.['aria-disabled'],
          disabled: disabled || triggerProps?.disabled,
          onClick: (event: MouseEvent<HTMLDivElement>) => {
            if (disabled) return;
            triggerProps?.onClick?.(event);
            base.onClick?.(event);
            if (!event.defaultPrevented) onOpenChange(!open);
          },
          onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
            triggerProps?.onKeyDown?.(event);
            handleKeyDown(event);
            if (!event.isPropagationStopped()) base.onKeyDown?.(event);
          },
          onKeyUp: (event: KeyboardEvent<HTMLDivElement>) => {
            triggerProps?.onKeyUp?.(event);
            if (!event.isPropagationStopped()) base.onKeyUp?.(event);
          },
          onFocus: (event: FocusEvent<HTMLElement>) => {
            triggerProps?.onFocus?.(event);
            base.onFocus?.(event);
          },
          onBlur: (event: FocusEvent<HTMLElement>) => {
            triggerProps?.onBlur?.(event);
            base.onBlur?.(event);
            closeOnBlur(event);
          },
        } as InputProps,
      )
    : null;

  return (
    <Popover.Root
      open={open && popupRole !== 'dialog'}
      onOpenChange={onOpenChange}
    >
      <Popover.Anchor asChild>
        {anchor ?? (
          // biome-ignore lint/a11y/noStaticElementInteractions: the trigger forwards pointer input to its combobox input.
          <div
            ref={rootRef}
            dir={direction}
            {...rootAttributes}
            data-tao-select-engine={custom ? undefined : ''}
            data-tao-control={custom ? undefined : ''}
            data-tao-multiple={multiple || undefined}
            data-tao-open={open || undefined}
            data-tao-size={size}
            data-tao-variant={variant}
            data-disabled={disabled || undefined}
            data-tao-error={status === 'error' || undefined}
            data-tao-warning={status === 'warning' || undefined}
            title={base.title}
            className={cx(base.className, classNames?.root)}
            style={{ ...styles?.root, ...base.style }}
            onKeyDown={base.onKeyDown}
            onKeyUp={base.onKeyUp}
            onMouseEnter={base.onMouseEnter}
            onMouseLeave={base.onMouseLeave}
            onFocus={base.onFocus}
            onBlur={(event) => {
              composingRef.current = false;
              base.onBlur?.(event);
              closeOnBlur(event);
            }}
            onMouseDown={(event) => {
              base.onMouseDown?.(event);
              if (disabled || event.defaultPrevented) return;
              // Keep focus on the input when pressing other trigger parts.
              if (event.target !== inputRef.current) {
                event.preventDefault();
                focusInput();
              }
            }}
            onClick={(event) => {
              base.onClick?.(event);
              if (disabled || event.defaultPrevented) return;
              const keepOpen =
                open &&
                event.target === inputRef.current &&
                (showSearch || mode === 'combobox');
              if (!keepOpen) onOpenChange(!open);
            }}
          >
            {base.prefix != null && (
              <span
                data-tao-select-engine-prefix=""
                className={cx(classNames?.prefix)}
                style={styles?.prefix}
              >
                {base.prefix}
              </span>
            )}
            {content}
            {showClear && (
              <button
                type="button"
                tabIndex={-1}
                aria-label={locale.clear}
                data-tao-select-engine-clear=""
                className={cx(classNames?.clear)}
                style={styles?.clear}
                onMouseDown={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                }}
                onClick={(event) => {
                  event.stopPropagation();
                  onClear();
                  focusInput();
                }}
              >
                {clear.clearIcon}
              </button>
            )}
            {suffix != null && suffix !== false && (
              <span
                data-tao-select-engine-suffix=""
                aria-hidden="true"
                className={cx(classNames?.suffix)}
                style={styles?.suffix}
              >
                {suffix}
              </span>
            )}
          </div>
        )}
      </Popover.Anchor>
      <Popover.Portal container={container}>
        <TaoPortalScope asChild direction={direction}>
          <Popover.Content
            ref={popupRef}
            {...popupAttributes}
            data-tao-select-engine-popup=""
            data-tao-size={size}
            className={cx(base.popupClassName, classNames?.popup?.root)}
            style={{
              ...widthStyle,
              ...base.popupStyle,
              ...styles?.popup?.root,
            }}
            side={side}
            align={align}
            sideOffset={4}
            collisionPadding={8}
            onScroll={base.onPopupScroll}
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
            onEscapeKeyDown={(event) => {
              if (composingRef.current) event.preventDefault();
            }}
            onInteractOutside={(event) => {
              if (rootRef.current?.contains(event.target as Node))
                event.preventDefault();
            }}
            onMouseDown={(event) => {
              // Popup clicks must not steal focus from a native text input.
              const target = event.target as HTMLElement;
              if (!target.closest('input, textarea, [contenteditable]'))
                event.preventDefault();
            }}
          >
            {popup}
          </Popover.Content>
        </TaoPortalScope>
      </Popover.Portal>
    </Popover.Root>
  );
});

function EngineTags({
  values,
  maxTagCount,
  maxTagPlaceholder,
  renderTag,
  classNames,
  styles,
}: {
  values: SelectEngineDisplayValue[];
  maxTagCount?: number | 'responsive';
  maxTagPlaceholder?: SelectEngineBaseProps['maxTagPlaceholder'];
  renderTag: (value: SelectEngineDisplayValue, index: number) => ReactNode;
  classNames?: SelectEngineSemantic<string, string>;
  styles?: SelectEngineSemantic<CSSProperties, string>;
}) {
  const responsive = maxTagCount === 'responsive';
  const containerRef = useRef<HTMLSpanElement>(null);
  const restRef = useRef<HTMLSpanElement>(null);
  const [fitCount, setFitCount] = useState(values.length);
  const count = responsive
    ? Math.min(fitCount, values.length)
    : typeof maxTagCount === 'number'
      ? maxTagCount
      : values.length;
  const omitted = values.slice(count);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!responsive || !container) return;
    const measure = () => {
      const items = Array.from(
        container.querySelectorAll<HTMLElement>(
          ':scope > [data-tao-select-engine-measure]',
        ),
      );
      const gap = Number.parseFloat(getComputedStyle(container).gap) || 0;
      const widths = items.map((item) => item.getBoundingClientRect().width);
      const available = container.clientWidth;
      const total =
        widths.reduce((sum, width) => sum + width, 0) +
        Math.max(0, widths.length - 1) * gap;
      let fit = widths.length;
      if (available > 0 && total > available) {
        let used = restRef.current?.getBoundingClientRect().width ?? 0;
        fit = 0;
        for (const width of widths) {
          if (used + gap + width > available) break;
          used += gap + width;
          fit++;
        }
      }
      setFitCount(fit);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  });

  if (values.length === 0) return null;
  const rest = (responsive || omitted.length > 0) && (
    <span
      ref={restRef}
      data-tao-select-engine-item=""
      data-tao-select-engine-rest=""
      data-tao-overflow={(responsive && omitted.length === 0) || undefined}
      aria-hidden={(responsive && omitted.length === 0) || undefined}
      className={cx(classNames?.item)}
      style={styles?.item}
    >
      <span
        data-tao-select-engine-item-content=""
        className={cx(classNames?.itemContent)}
        style={styles?.itemContent}
      >
        {typeof maxTagPlaceholder === 'function'
          ? maxTagPlaceholder(omitted)
          : (maxTagPlaceholder ?? `+ ${omitted.length} ...`)}
      </span>
    </span>
  );
  const shown = responsive ? values : values.slice(0, count);
  const tags = shown.map((value, index) => (
    <span
      key={value.key}
      data-tao-select-engine-measure=""
      data-tao-overflow={(responsive && index >= count) || undefined}
      aria-hidden={(responsive && index >= count) || undefined}
    >
      {renderTag(value, index)}
    </span>
  ));
  return responsive ? (
    <span ref={containerRef} data-tao-select-engine-tags="">
      {tags}
      {rest}
    </span>
  ) : (
    <>
      {tags}
      {rest}
    </>
  );
}
