/* biome-ignore-all lint/a11y/noNoninteractiveElementToInteractiveRole: ul[role="radiogroup"] preserves antd Rate DOM structure and CSS selectors */
/* biome-ignore-all lint/a11y/useSemanticElements: star rating renders custom two-layer SVG glyph radios */
import {
  type AriaAttributes,
  type CSSProperties,
  type FocusEvent,
  forwardRef,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  type TaoSize,
  useTaoConfig,
  useTaoDirection,
} from '../../provider/tao-context';
import {
  cx,
  type SemanticClassNames,
  type SemanticStyles,
} from '../../utils/semantic';
import { useNativeFormReset } from '../../utils/use-native-form-reset';
import { Tooltip, type TooltipProps } from '../tooltip/tooltip';
import './rate.css';

export interface RateRef {
  focus: () => void;
  blur: () => void;
}

export interface RateStarProps {
  index?: number;
  count?: number;
  value?: number;
  allowHalf?: boolean;
  disabled?: boolean;
  focused?: boolean;
}

export type RateSemanticPart = 'root' | 'item';

export interface RateProps
  extends Omit<
      HTMLAttributes<HTMLUListElement>,
      'onChange' | 'onFocus' | 'onBlur' | 'onKeyDown'
    >,
    Pick<AriaAttributes, 'aria-label' | 'aria-labelledby'> {
  prefixCls?: string;
  rootClassName?: string;
  size?: TaoSize | 'middle';
  count?: number;
  value?: number;
  defaultValue?: number;
  allowHalf?: boolean;
  allowClear?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  keyboard?: boolean;
  autoFocus?: boolean;
  tabIndex?: number;
  direction?: 'ltr' | 'rtl';
  character?: ReactNode | ((props: RateStarProps) => ReactNode);
  characterRender?: (
    origin: ReactElement,
    props: RateStarProps,
  ) => ReactElement;
  tooltips?: (Omit<TooltipProps, 'children'> | string)[];
  onChange?: (value: number) => void;
  onHoverChange?: (value: number) => void;
  onFocus?: (event: FocusEvent<HTMLUListElement>) => void;
  onBlur?: (event: FocusEvent<HTMLUListElement>) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLUListElement>) => void;
  classNames?: SemanticClassNames<RateSemanticPart>;
  styles?: SemanticStyles<RateSemanticPart>;
}

const Star = (
  <svg
    data-tao-rate-icon=""
    viewBox="0 0 24 24"
    width="1em"
    height="1em"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="m12 2.4 2.96 6 6.62.96-4.8 4.67 1.14 6.6L12 17.52l-5.92 3.11 1.13-6.6-4.79-4.67L9.04 8.4Z" />
  </svg>
);

export const Rate = forwardRef<RateRef, RateProps>((props, ref) => {
  const {
    prefixCls = 'tao-rate',
    rootClassName,
    className,
    classNames,
    style,
    styles,
    tooltips,
    size,
    disabled,
    readOnly = false,
    allowHalf = false,
    allowClear = true,
    character = Star,
    characterRender,
    direction: directionProp,
    count = 5,
    keyboard = true,
    tabIndex = 0,
    autoFocus,
    value,
    defaultValue,
    onChange,
    onHoverChange,
    onFocus,
    onBlur,
    onKeyDown,
    ...rest
  } = props;

  const [direction, directionRef] = useTaoDirection(
    directionProp === undefined
      ? undefined
      : directionProp === 'rtl'
        ? 'rtl'
        : 'ltr',
  );
  const config = useTaoConfig();
  const resolvedDisabled = disabled ?? config.disabled;
  const locked = resolvedDisabled || readOnly;
  const controlled = 'value' in props;
  const [internalValue, setInternalValue] = useState(defaultValue ?? 0);
  const [hoverValue, setHoverValue] = useState<number | null>(null);
  if (hoverValue !== null && (locked || hoverValue > count))
    setHoverValue(null);
  const [focused, setFocused] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  const starId = useId();
  const initialFocus = useRef(autoFocus && !locked);
  useEffect(() => {
    if (initialFocus.current) listRef.current?.focus();
  }, []);

  useNativeFormReset(
    () => listRef.current?.closest('form'),
    () => {
      setHoverValue(null);
      if (!controlled) setInternalValue(defaultValue ?? 0);
    },
  );

  const selectedValue = Math.min(
    count,
    Math.max(0, controlled ? (value ?? 0) : internalValue),
  );
  const displayValue = hoverValue ?? selectedValue;

  const numberLocale = config.locale.numberLocale;
  const numberFormat = useMemo(
    () => new Intl.NumberFormat(numberLocale),
    [numberLocale],
  );

  useImperativeHandle(
    ref,
    () => ({
      focus: () => listRef.current?.focus(),
      blur: () => {
        const list = listRef.current;
        const active = list?.ownerDocument.activeElement;
        if (active instanceof HTMLElement && list?.contains(active))
          active.blur();
      },
    }),
    [],
  );

  const commitValue = (next: number) => {
    setHoverValue(null);
    const bounded = Math.min(count, Math.max(0, next));
    if (!controlled) setInternalValue(bounded);
    onChange?.(bounded);
  };

  const getStarValue = (star: HTMLElement, clientX: number) => {
    const score = Number(star.getAttribute('aria-posinset'));
    if (!allowHalf) return score;
    const rect = star.getBoundingClientRect();
    if (rect.width <= 0) return score;
    const offset =
      direction === 'rtl' ? rect.right - clientX : clientX - rect.left;
    return offset < rect.width / 2 ? score - 0.5 : score;
  };

  const activateStar = (score: number) => {
    commitValue(allowClear && score === selectedValue ? 0 : score);
  };

  const handleStarHover = (event: MouseEvent<HTMLElement>) => {
    if (locked) return;
    const starVal = getStarValue(event.currentTarget, event.clientX);
    if (starVal !== hoverValue) {
      setHoverValue(starVal);
      onHoverChange?.(starVal);
    }
  };

  const handleListKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    onKeyDown?.(event);
    if (locked || !keyboard || event.defaultPrevented) return;
    if (event.key === 'Enter' || event.key === ' ') {
      const star = (event.target as HTMLElement).closest(
        '[data-tao-rate-item] > [role="radio"]',
      );
      if (!star) return;
      event.preventDefault();
      if (!event.repeat)
        activateStar(Number(star.getAttribute('aria-posinset')));
      return;
    }
    const isRtl = direction === 'rtl';
    const step = allowHalf ? 0.5 : 1;
    const increase = isRtl
      ? event.key === 'ArrowLeft'
      : event.key === 'ArrowRight';
    const decrease = isRtl
      ? event.key === 'ArrowRight'
      : event.key === 'ArrowLeft';
    if (!increase && !decrease) return;
    event.preventDefault();
    if (event.target !== event.currentTarget) event.currentTarget.focus();
    if (increase && selectedValue < count) commitValue(selectedValue + step);
    if (decrease && selectedValue > 0) commitValue(selectedValue - step);
  };

  return (
    <span ref={directionRef} dir={direction} style={{ display: 'contents' }}>
      <ul
        {...rest}
        ref={listRef}
        role="radiogroup"
        tabIndex={locked ? -1 : tabIndex}
        aria-activedescendant={
          rest['aria-activedescendant'] ??
          (selectedValue > 0
            ? `${starId}-${Math.ceil(selectedValue)}`
            : undefined)
        }
        data-tao-rate=""
        data-tao-size={size === 'middle' ? 'medium' : (size ?? config.size)}
        data-tao-disabled={resolvedDisabled ? '' : undefined}
        data-tao-readonly={readOnly ? '' : undefined}
        aria-readonly={readOnly || undefined}
        aria-disabled={resolvedDisabled || undefined}
        className={cx(
          prefixCls,
          locked && `${prefixCls}-disabled`,
          direction === 'rtl' && `${prefixCls}-rtl`,
          classNames?.root,
          rootClassName,
          className,
        )}
        style={{ ...styles?.root, ...style } as CSSProperties}
        onFocus={(event) => {
          if (event.currentTarget.contains(event.relatedTarget)) return;
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          if (event.currentTarget.contains(event.relatedTarget)) return;
          setFocused(false);
          onBlur?.(event);
        }}
        onMouseLeave={() => {
          if (hoverValue !== null) {
            setHoverValue(null);
            onHoverChange?.(selectedValue);
          }
        }}
        onClick={(event) => {
          rest.onClick?.(event);
          if (locked || event.defaultPrevented) return;
          const star = (event.target as HTMLElement).closest<HTMLElement>(
            '[data-tao-rate-item] > [role="radio"]',
          );
          if (star) activateStar(getStarValue(star, event.clientX));
        }}
        onKeyDown={handleListKeyDown}
      >
        {Array.from({ length: count }, (_, index) => {
          const starKey = `star-${index}`;
          const info: RateStarProps = {
            index,
            count,
            value: displayValue,
            allowHalf,
            disabled: locked,
            focused,
          };
          const half =
            allowHalf && displayValue > index && displayValue < index + 1;
          const full = displayValue >= index + 1;
          const checked = selectedValue > index && selectedValue <= index + 1;
          const score = numberFormat.format(
            checked ? selectedValue : index + 1,
          );
          const charNode =
            typeof character === 'function' ? character(info) : character;

          const itemNode = (
            <li
              key={starKey}
              data-tao-rate-item=""
              data-tao-half={half ? '' : undefined}
              data-tao-full={full ? '' : undefined}
              className={cx(
                `${prefixCls}-star`,
                full && `${prefixCls}-star-full`,
                half && `${prefixCls}-star-half`,
                classNames?.item,
              )}
              style={styles?.item}
            >
              <div
                role="radio"
                id={`${starId}-${index + 1}`}
                tabIndex={-1}
                aria-checked={checked}
                aria-posinset={index + 1}
                aria-setsize={count}
                aria-label={`${score} / ${numberFormat.format(count)}`}
                onMouseMove={handleStarHover}
              >
                <div className={`${prefixCls}-star-first`}>{charNode}</div>
                <div className={`${prefixCls}-star-second`}>{charNode}</div>
              </div>
            </li>
          );

          const rendered = characterRender
            ? characterRender(itemNode, info)
            : itemNode;
          const tip = tooltips?.[index];
          return tip ? (
            <Tooltip
              key={starKey}
              {...(typeof tip === 'string' ? { title: tip } : tip)}
            >
              {rendered}
            </Tooltip>
          ) : (
            rendered
          );
        })}
      </ul>
    </span>
  );
});
Rate.displayName = 'Rate';
