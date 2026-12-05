/* biome-ignore-all lint/a11y/noNoninteractiveElementToInteractiveRole: menu/menuitem semantics on ul/li match WAI-ARIA and existing CSS selectors */
/* biome-ignore-all lint/a11y/useKeyWithClickEvents: keyboard navigation is handled on the controlling textarea */
/* biome-ignore-all lint/a11y/useFocusableInteractive: focus stays on the textarea while arrow keys track active menuitem */
import {
  Children,
  type CSSProperties,
  forwardRef,
  isValidElement,
  type KeyboardEvent,
  type ReactNode,
  type TextareaHTMLAttributes,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  type TaoSize,
  type TaoStatus,
  useTaoDirection,
  useTaoInternalConfig,
} from '../../provider/tao-context';
import { TaoPortalScope } from '../../provider/tao-portal-scope';
import {
  cx,
  type SemanticClassNames,
  type SemanticStyles,
} from '../../utils/semantic';
import { CloseIcon } from '../select/select-icons';
import { Spinner } from '../spinner/spinner';
import type { SelectEngineVariant } from '../tree-select/select-engine';
import '../../theme/control.css';
import './mentions.css';

export type MentionPlacement = 'top' | 'bottom';

export interface MentionsOptionProps {
  value: string;
  label?: ReactNode;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
  key?: string;
}

export interface MentionsRef {
  focus: () => void;
  blur: () => void;
  textarea: HTMLTextAreaElement | null;
  nativeElement: HTMLDivElement | null;
}

export type MentionsSemanticPart = 'root' | 'textarea' | 'popup' | 'suffix';
export type MentionSemanticType = {
  classNames?: SemanticClassNames<MentionsSemanticPart>;
  styles?: SemanticStyles<MentionsSemanticPart>;
};

export interface MentionsProps
  extends Omit<
    TextareaHTMLAttributes<HTMLTextAreaElement>,
    'onChange' | 'onSelect' | 'prefix' | 'value' | 'defaultValue'
  > {
  prefixCls?: string;
  rootClassName?: string;
  loading?: boolean;
  status?: TaoStatus;
  variant?: SelectEngineVariant;
  size?: TaoSize | 'middle';
  direction?: 'ltr' | 'rtl';
  value?: string;
  defaultValue?: string;
  onChange?: (text: string) => void;
  onSelect?: (option: MentionsOptionProps, prefix: string) => void;
  onSearch?: (text: string, prefix: string) => void;
  onClear?: () => void;
  prefix?: string | string[];
  split?: string;
  placement?: MentionPlacement;
  options?: MentionsOptionProps[];
  children?: ReactNode;
  filterOption?:
    | false
    | ((input: string, option: MentionsOptionProps) => boolean);
  validateSearch?: (text: string, props: MentionsProps) => boolean;
  notFoundContent?: ReactNode;
  allowClear?: boolean | { clearIcon?: ReactNode };
  autoSize?: boolean | { minRows?: number; maxRows?: number };
  popupClassName?: string;
  popupRender?: (menu: ReactNode) => ReactNode;
  getPopupContainer?: () => HTMLElement;
  classNames?:
    | MentionSemanticType['classNames']
    | ((info: { props: MentionsProps }) => MentionSemanticType['classNames']);
  styles?:
    | MentionSemanticType['styles']
    | ((info: { props: MentionsProps }) => MentionSemanticType['styles']);
}

export type MentionProps = MentionsProps;

export interface MentionsConfig {
  prefix?: string | string[];
  split?: string;
}

export interface MentionsEntity {
  prefix: string;
  value: string;
}

/** @deprecated Prefer MentionsOptionProps and the options prop. */
export interface MentionsLegacyOptionProps {
  value: string;
  children: ReactNode;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
  [key: string]: unknown;
}

function MentionsOption(_props: MentionsLegacyOptionProps): null {
  return null;
}

function getMentions(
  value = '',
  { prefix = '@', split = ' ' }: MentionsConfig = {},
): MentionsEntity[] {
  const prefixes = (Array.isArray(prefix) ? prefix : [prefix])
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (!prefixes.length) return [];
  const tokens = split === ' ' ? value.split(/\s+/u) : value.split(split);
  return tokens.flatMap((text) => {
    const match = prefixes.find((candidate) => text.startsWith(candidate));
    return match !== undefined && text.length > match.length
      ? [{ prefix: match, value: text.slice(match.length) }]
      : [];
  });
}

function findActiveTrigger(
  text: string,
  caret: number,
  prefixes: string[],
  split: string,
): { prefix: string; location: number; query: string } | null {
  const before = text.slice(0, caret);
  let best: { prefix: string; location: number; query: string } | null = null;
  for (const p of prefixes) {
    if (!p) continue;
    const idx = before.lastIndexOf(p);
    if (idx === -1) continue;
    // Must be at start or preceded by whitespace / split
    if (idx > 0) {
      const prevChar = before[idx - 1]!;
      const validBoundary =
        split === ' '
          ? /\s/.test(prevChar)
          : prevChar === split || /\s/.test(prevChar);
      if (!validBoundary) continue;
    }
    const query = before.slice(idx + p.length);
    if (split && query.includes(split)) continue;
    if (/\s/.test(query)) continue;
    if (
      !best ||
      idx > best.location ||
      (idx === best.location && p.length > best.prefix.length)
    ) {
      best = { prefix: p, location: idx, query };
    }
  }
  return best;
}

function defaultFilterOption(
  input: string,
  option: MentionsOptionProps,
): boolean {
  if (!input) return true;
  const q = input.toLowerCase();
  const labelText = typeof option.label === 'string' ? option.label : '';
  return (
    option.value.toLowerCase().includes(q) ||
    labelText.toLowerCase().includes(q)
  );
}

const MentionsComponent = forwardRef<MentionsRef, MentionsProps>(
  (props, ref) => {
    const config = useTaoInternalConfig();
    const {
      size: sizeProp = config.size,
      disabled = config.disabled,
      variant = config.variant,
      status,
      loading = false,
      prefixCls = 'tao-mentions',
      className,
      rootClassName,
      style,
      classNames,
      styles,
      allowClear,
      options,
      children,
      prefix = '@',
      split = ' ',
      filterOption,
      validateSearch,
      notFoundContent = config.locale.noResults,
      popupClassName,
      popupRender,
      getPopupContainer,
      value,
      defaultValue = '',
      onChange,
      onSelect,
      onSearch,
      onClear,
      onKeyDown,
      onKeyDownCapture,
      onKeyUp,
      onBlur,
      readOnly,
      direction: directionProp,
      autoSize: _autoSize,
      placement: _placement,
      ...textareaRest
    } = props;

    const size = sizeProp === 'middle' ? 'medium' : sizeProp;
    const resolvedProps = { ...props, size, disabled, variant };
    const classes =
      typeof classNames === 'function'
        ? classNames({ props: resolvedProps })
        : classNames;
    const semanticStyles =
      typeof styles === 'function' ? styles({ props: resolvedProps }) : styles;
    const [direction, directionRef] = useTaoDirection(directionProp);

    const controlled = 'value' in props;
    const [innerValue, setInnerValue] = useState(defaultValue);
    const currentValue = controlled ? (value ?? '') : innerValue;

    const [measuring, setMeasuring] = useState<{
      prefix: string;
      location: number;
      query: string;
    } | null>(null);
    const [activeIndex, setActiveIndex] = useState(0);
    const composingRef = useRef(false);
    const rootRef = useRef<HTMLDivElement | null>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    useImperativeHandle(
      ref,
      () => ({
        focus: () => textareaRef.current?.focus(),
        blur: () => textareaRef.current?.blur(),
        get textarea() {
          return textareaRef.current;
        },
        get nativeElement() {
          return rootRef.current;
        },
      }),
      [],
    );

    const prefixes = useMemo(
      () => (Array.isArray(prefix) ? prefix : [prefix]).filter(Boolean),
      [prefix],
    );

    const mergedOptions = useMemo<MentionsOptionProps[]>(() => {
      if (loading) {
        return [
          {
            value: '__tao_loading__',
            disabled: true,
            label: <Spinner size="small" />,
          },
        ];
      }
      if (options !== undefined) return options;
      const legacy: MentionsOptionProps[] = [];
      Children.forEach(children, (child) => {
        if (isValidElement<MentionsLegacyOptionProps>(child)) {
          legacy.push({
            value: child.props.value ?? '',
            label: child.props.children ?? child.props.value,
            disabled: child.props.disabled,
            className: child.props.className,
            style: child.props.style,
          });
        }
      });
      return legacy;
    }, [children, loading, options]);

    const visibleOptions = useMemo(() => {
      if (!measuring) return [];
      if (loading) return mergedOptions;
      if (filterOption === false) return mergedOptions;
      const fn =
        typeof filterOption === 'function' ? filterOption : defaultFilterOption;
      return mergedOptions.filter((opt) => fn(measuring.query, opt));
    }, [filterOption, loading, measuring, mergedOptions]);

    const firstEnabledIndex = useMemo(
      () => visibleOptions.findIndex((o) => !o.disabled),
      [visibleOptions],
    );

    const effectiveActiveIndex =
      activeIndex >= 0 &&
      activeIndex < visibleOptions.length &&
      !visibleOptions[activeIndex]?.disabled
        ? activeIndex
        : firstEnabledIndex;

    const commitValue = (next: string) => {
      if (!controlled) setInnerValue(next);
      onChange?.(next);
    };

    const syncMeasure = (text: string, caret: number) => {
      const hit = findActiveTrigger(text, caret, prefixes, split);
      if (hit && (!validateSearch || validateSearch(hit.query, props))) {
        setMeasuring(hit);
        setActiveIndex(0);
        onSearch?.(hit.query, hit.prefix);
      } else {
        setMeasuring(null);
      }
    };

    const selectOption = (option: MentionsOptionProps) => {
      if (!measuring || option.disabled || loading) return;
      const before = currentValue.slice(0, measuring.location);
      const afterStart =
        measuring.location + measuring.prefix.length + measuring.query.length;
      const after = currentValue.slice(afterStart);
      const inserted = `${measuring.prefix}${option.value}${split}`;
      const next = `${before}${inserted}${after}`;
      const nextCaret = before.length + inserted.length;
      commitValue(next);
      onSelect?.(option, measuring.prefix);
      setMeasuring(null);
      requestAnimationFrame(() => {
        textareaRef.current?.setSelectionRange(nextCaret, nextCaret);
      });
    };

    const moveActive = (delta: 1 | -1) => {
      if (!visibleOptions.length) return;
      const len = visibleOptions.length;
      let next = effectiveActiveIndex < 0 ? 0 : effectiveActiveIndex;
      for (let i = 0; i < len; i += 1) {
        next = (next + delta + len) % len;
        if (!visibleOptions[next]?.disabled) {
          setActiveIndex(next);
          return;
        }
      }
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
      const isComposing =
        composingRef.current ||
        event.nativeEvent.isComposing ||
        event.keyCode === 229;
      if (measuring && !isComposing) {
        if (event.key === 'ArrowDown' || event.keyCode === 40) {
          event.preventDefault();
          moveActive(1);
          onKeyDown?.(event);
          return;
        }
        if (event.key === 'ArrowUp' || event.keyCode === 38) {
          event.preventDefault();
          moveActive(-1);
          onKeyDown?.(event);
          return;
        }
        if (event.key === 'Enter' || event.keyCode === 13) {
          const chosen = visibleOptions[effectiveActiveIndex];
          if (chosen && !chosen.disabled && !loading) {
            event.preventDefault();
            selectOption(chosen);
          }
          onKeyDown?.(event);
          return;
        }
        if (event.key === 'Escape' || event.keyCode === 27) {
          event.preventDefault();
          setMeasuring(null);
          onKeyDown?.(event);
          return;
        }
      }
      onKeyDown?.(event);
    };

    const showClear = Boolean(allowClear) && !readOnly && !disabled;
    const clearIcon =
      typeof allowClear === 'object' && allowClear.clearIcon !== undefined ? (
        allowClear.clearIcon
      ) : (
        <CloseIcon />
      );

    const menuNode = (
      <ul role="menu" className={`${prefixCls}-menu`}>
        {visibleOptions.length > 0 ? (
          visibleOptions.map((option, index) => {
            const active = index === effectiveActiveIndex && !option.disabled;
            return (
              <li
                key={option.key ?? option.value}
                role="menuitem"
                aria-disabled={option.disabled || undefined}
                className={cx(
                  `${prefixCls}-menu-item`,
                  active && `${prefixCls}-menu-item-active`,
                  option.disabled && `${prefixCls}-menu-item-disabled`,
                  option.className,
                )}
                style={option.style}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => {
                  if (!option.disabled) setActiveIndex(index);
                }}
                onClick={() => selectOption(option)}
              >
                {option.label ?? option.value}
              </li>
            );
          })
        ) : (
          <li
            role="menuitem"
            aria-disabled="true"
            className={`${prefixCls}-menu-item ${prefixCls}-menu-item-disabled`}
          >
            {notFoundContent}
          </li>
        )}
      </ul>
    );

    const popupHost =
      typeof document !== 'undefined'
        ? (getPopupContainer?.() ?? document.body)
        : null;

    return (
      <div
        ref={(el) => {
          rootRef.current = el;
          directionRef(el);
        }}
        data-tao-mentions=""
        data-tao-control=""
        data-tao-size={size}
        data-tao-variant={variant}
        data-disabled={disabled || undefined}
        data-tao-error={status === 'error' || undefined}
        data-tao-warning={status === 'warning' || undefined}
        dir={direction}
        className={cx(className, rootClassName, classes?.root)}
        style={{ ...semanticStyles?.root, ...style }}
      >
        <div className={cx(prefixCls, showClear && `${prefixCls}-has-suffix`)}>
          <textarea
            {...textareaRest}
            ref={textareaRef}
            dir={direction}
            disabled={disabled}
            readOnly={readOnly}
            aria-invalid={status === 'error' ? true : props['aria-invalid']}
            value={currentValue}
            className={cx(classes?.textarea)}
            style={{ resize: style?.resize, ...semanticStyles?.textarea }}
            onCompositionStart={(event) => {
              composingRef.current = true;
              props.onCompositionStart?.(event);
            }}
            onCompositionEnd={(event) => {
              composingRef.current = false;
              props.onCompositionEnd?.(event);
            }}
            onChange={(event) => {
              const next = event.target.value;
              commitValue(next);
              const caret = event.target.selectionStart ?? next.length;
              syncMeasure(next, caret);
            }}
            onKeyDownCapture={onKeyDownCapture}
            onKeyDown={handleKeyDown}
            onKeyUp={(event) => {
              onKeyUp?.(event);
              if (
                event.key === 'ArrowDown' ||
                event.key === 'ArrowUp' ||
                event.key === 'Enter' ||
                event.key === 'Escape'
              ) {
                return;
              }
              const target = event.currentTarget;
              syncMeasure(
                target.value,
                target.selectionStart ?? target.value.length,
              );
            }}
            onBlur={(event) => {
              setMeasuring(null);
              onBlur?.(event);
            }}
          />
          {showClear && (
            <span
              className={cx(`${prefixCls}-suffix`, classes?.suffix)}
              style={semanticStyles?.suffix}
            >
              <button
                type="button"
                aria-label={config.locale.clear}
                className={cx(
                  `${prefixCls}-clear-icon`,
                  !currentValue && `${prefixCls}-clear-icon-hidden`,
                )}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  commitValue('');
                  setMeasuring(null);
                  onClear?.();
                }}
              >
                {clearIcon}
              </button>
            </span>
          )}
        </div>
        {measuring &&
          popupHost &&
          createPortal(
            <TaoPortalScope asChild direction={direction}>
              <div
                data-tao-mentions-popup=""
                data-tao-size={size}
                className={cx(classes?.popup, popupClassName, rootClassName)}
                style={{
                  ...config.tokenStyle,
                  position: 'absolute',
                  maxWidth: 'calc(100vw - 16px)',
                  zIndex: 'var(--tao-z-index-popup)' as CSSProperties['zIndex'],
                  ...semanticStyles?.popup,
                }}
              >
                {popupRender ? popupRender(menuNode) : menuNode}
              </div>
            </TaoPortalScope>,
            popupHost,
          )}
      </div>
    );
  },
);
MentionsComponent.displayName = 'Mentions';

export const Mentions = Object.assign(MentionsComponent, {
  Option: MentionsOption,
  getMentions,
});
