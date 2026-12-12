/* biome-ignore-all lint/a11y/noNoninteractiveElementToInteractiveRole: menu/menuitem semantics on ul/li match WAI-ARIA and existing CSS selectors */
/* biome-ignore-all lint/a11y/useKeyWithClickEvents: keyboard navigation is handled on the controlling textarea */
/* biome-ignore-all lint/a11y/useFocusableInteractive: focus stays on the textarea while arrow keys track active menuitem */
import * as Popover from '@radix-ui/react-popover';
import {
  Children,
  type CSSProperties,
  forwardRef,
  isValidElement,
  type KeyboardEvent,
  type ReactNode,
  type TextareaHTMLAttributes,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  type TaoSize,
  type TaoStatus,
  useTaoDirection,
  useTaoInternalConfig,
} from '../../provider/tao-context';
import { TaoPortalScope } from '../../provider/tao-portal-scope';
import { mergeRefs } from '../../utils/refs';
import { scrollIntoView } from '../../utils/scroll-into-view';
import {
  cx,
  type SemanticClassNames,
  type SemanticStyles,
} from '../../utils/semantic';
import { useNativeFormReset } from '../../utils/use-native-form-reset';
import { CloseIcon } from '../select/select-icons';
import { Spinner } from '../spinner/spinner';
import { useTextareaAutoSize } from '../textarea/use-textarea-auto-size';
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
  const tokens = (
    split && split !== ' ' ? value.split(split) : [value]
  ).flatMap((part) => part.split(/\s+/u));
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
      const validBoundary =
        /\s/.test(before[idx - 1]!) || (split && before.endsWith(split, idx));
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

interface MentionMatch {
  text: string;
  prefix: string;
  location: number;
  query: string;
}

function completeMention(
  { text, prefix, location, query }: MentionMatch,
  value: string,
  split: string,
  maxLength?: number,
) {
  const start = location + prefix.length;
  const name = text.slice(0, start) + value;
  let after = text.slice(start + query.length);
  // A completion from the middle of a name can already include its suffix.
  const suffix = after.split(/\s/u, 1)[0];
  const remainder = split ? suffix.split(split, 1)[0] : suffix;
  if (
    remainder &&
    value.toLowerCase().startsWith((query + remainder).toLowerCase())
  )
    after = after.slice(remainder.length);
  const separator = after.startsWith(split) ? '' : split;
  if (
    maxLength != null &&
    name.length + after.length + separator.length > maxLength
  ) {
    if (after || name.length > maxLength) return;
    return { text: name, caret: name.length };
  }
  return { text: name + separator + after, caret: name.length + split.length };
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
      autoSize,
      placement = 'bottom',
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

    const [measuring, setMeasuring] = useState<MentionMatch | null>(null);
    const [activeIndex, setActiveIndex] = useState(0);
    const composingRef = useRef(false);
    const rootRef = useRef<HTMLDivElement | null>(null);
    const mergedRef = useMemo(
      () => mergeRefs<HTMLDivElement>(rootRef, directionRef),
      [directionRef],
    );
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    useNativeFormReset(
      () => textareaRef.current?.form,
      () => {
        composingRef.current = false;
        setMeasuring(null);
        if (!controlled) setInnerValue(defaultValue);
      },
    );
    const measureRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLUListElement>(null);
    const menuId = useId();
    const measuredStyle = useTextareaAutoSize(
      textareaRef,
      autoSize,
      currentValue,
    );
    const syncScroll = () => {
      if (measureRef.current && textareaRef.current) {
        measureRef.current.scrollTop = textareaRef.current.scrollTop;
        measureRef.current.scrollLeft = textareaRef.current.scrollLeft;
      }
    };
    useLayoutEffect(syncScroll);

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
    if (
      measuring &&
      (disabled ||
        readOnly ||
        measuring.text !== currentValue ||
        !prefixes.includes(measuring.prefix))
    )
      setMeasuring(null);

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
      const filter = filterOption ?? defaultFilterOption;
      const matches = filter
        ? mergedOptions.filter((opt) => filter(measuring.query, opt))
        : mergedOptions;
      if (props.maxLength == null) return matches;
      return matches.map((option) =>
        option.disabled ||
        completeMention(measuring, option.value, split, props.maxLength)
          ? option
          : { ...option, disabled: true },
      );
    }, [
      filterOption,
      loading,
      measuring,
      mergedOptions,
      props.maxLength,
      split,
    ]);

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
      if (disabled || readOnly) return;
      const hit = findActiveTrigger(text, caret, prefixes, split);
      if (hit && (!validateSearch || validateSearch(hit.query, props))) {
        if (
          measuring?.text === text &&
          measuring.prefix === hit.prefix &&
          measuring.location === hit.location &&
          measuring.query === hit.query
        )
          return;
        setMeasuring({ ...hit, text });
        setActiveIndex(0);
        onSearch?.(hit.query, hit.prefix);
      } else {
        setMeasuring(null);
      }
    };

    const selectOption = (option: MentionsOptionProps) => {
      if (!measuring || option.disabled || loading) return;
      const edit = completeMention(
        measuring,
        option.value,
        split,
        props.maxLength,
      );
      if (!edit) return;
      commitValue(edit.text);
      onSelect?.(option, measuring.prefix);
      setMeasuring(null);
      requestAnimationFrame(() => {
        textareaRef.current?.setSelectionRange(edit.caret, edit.caret);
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
          const menu = menuRef.current;
          const item = menu?.children[next];
          if (item) scrollIntoView(item, { block: 'nearest', boundary: menu });
          return;
        }
      }
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
      onKeyDown?.(event);
      if (event.defaultPrevented) return;
      const isComposing =
        composingRef.current ||
        event.nativeEvent.isComposing ||
        event.keyCode === 229;
      if (measuring && !isComposing) {
        if (event.key === 'ArrowDown' || event.keyCode === 40) {
          event.preventDefault();
          moveActive(1);
          return;
        }
        if (event.key === 'ArrowUp' || event.keyCode === 38) {
          event.preventDefault();
          moveActive(-1);
          return;
        }
        if (event.key === 'Enter' || event.keyCode === 13) {
          const chosen = visibleOptions[effectiveActiveIndex];
          if (chosen && !chosen.disabled && !loading) {
            event.preventDefault();
            selectOption(chosen);
          }
          return;
        }
        if (event.key === 'Escape' || event.keyCode === 27) {
          event.preventDefault();
          setMeasuring(null);
        }
      }
    };

    const showClear = Boolean(allowClear) && !readOnly && !disabled;
    const clearIcon =
      typeof allowClear === 'object' && allowClear.clearIcon !== undefined ? (
        allowClear.clearIcon
      ) : (
        <CloseIcon />
      );

    const menuNode = (
      <ul ref={menuRef} id={menuId} role="menu" className={`${prefixCls}-menu`}>
        {visibleOptions.length > 0 ? (
          visibleOptions.map((option, index) => {
            const active = index === effectiveActiveIndex && !option.disabled;
            return (
              <li
                key={option.key ?? option.value}
                id={`${menuId}-${index}`}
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
                onMouseMove={() => {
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

    const caret = measuring
      ? measuring.location + measuring.prefix.length + measuring.query.length
      : 0;

    return (
      <div
        ref={mergedRef}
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
            aria-controls={measuring ? menuId : textareaRest['aria-controls']}
            aria-activedescendant={
              measuring && effectiveActiveIndex >= 0
                ? `${menuId}-${effectiveActiveIndex}`
                : textareaRest['aria-activedescendant']
            }
            dir={direction}
            disabled={disabled}
            readOnly={readOnly}
            aria-invalid={status === 'error' ? true : props['aria-invalid']}
            value={currentValue}
            className={cx(classes?.textarea)}
            style={{
              resize: autoSize ? 'none' : style?.resize,
              ...semanticStyles?.textarea,
              ...measuredStyle,
            }}
            onScroll={(event) => {
              syncScroll();
              props.onScroll?.(event);
            }}
            onClick={(event) => {
              props.onClick?.(event);
              if (measuring && !event.defaultPrevented)
                syncMeasure(currentValue, event.currentTarget.selectionStart);
            }}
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
              composingRef.current = false;
              setMeasuring(null);
              onBlur?.(event);
            }}
          />
          {measuring && (
            <Popover.Root
              open
              onOpenChange={(open) => {
                if (!open) setMeasuring(null);
              }}
            >
              <div
                ref={measureRef}
                aria-hidden="true"
                className={`${prefixCls}-measure`}
              >
                {currentValue.slice(0, caret)}
                <Popover.Anchor asChild>
                  <span>{'\u200b'}</span>
                </Popover.Anchor>
                {currentValue.slice(caret)}
              </div>
              <Popover.Portal container={getPopupContainer?.()}>
                <TaoPortalScope asChild direction={direction}>
                  <Popover.Content
                    role="presentation"
                    data-tao-mentions-popup=""
                    data-tao-size={size}
                    className={cx(
                      classes?.popup,
                      popupClassName,
                      rootClassName,
                    )}
                    style={{
                      zIndex: 'var(--tao-z-index-popup)',
                      ...semanticStyles?.popup,
                    }}
                    side={placement}
                    align="start"
                    sideOffset={4}
                    collisionPadding={8}
                    onOpenAutoFocus={(event) => event.preventDefault()}
                    onCloseAutoFocus={(event) => event.preventDefault()}
                    onEscapeKeyDown={(event) => {
                      if (composingRef.current) event.preventDefault();
                    }}
                    onInteractOutside={(event) => {
                      if (rootRef.current?.contains(event.target as Node))
                        event.preventDefault();
                    }}
                  >
                    {popupRender ? popupRender(menuNode) : menuNode}
                  </Popover.Content>
                </TaoPortalScope>
              </Popover.Portal>
            </Popover.Root>
          )}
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
      </div>
    );
  },
);
MentionsComponent.displayName = 'Mentions';

export const Mentions = Object.assign(MentionsComponent, {
  Option: MentionsOption,
  getMentions,
});
