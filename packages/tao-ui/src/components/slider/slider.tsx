/* biome-ignore-all lint/a11y/noStaticElementInteractions: slider mark labels support pointer clicks while keyboard control lives on slider handles */
/* biome-ignore-all lint/a11y/useKeyWithClickEvents: slider keyboard control is on role="slider" handles */
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import {
  type AriaAttributes,
  type CSSProperties,
  forwardRef,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTaoConfig, useTaoDirection } from '../../provider/tao-context';
import { TaoPortalScope } from '../../provider/tao-portal-scope';
import { useCommittedRef } from '../../utils/refs';
import {
  cx,
  type SemanticClassNames,
  type SemanticStyles,
} from '../../utils/semantic';
import { useNativeFormReset } from '../../utils/use-native-form-reset';
import type { TooltipProps } from '../tooltip/tooltip';
import '../tooltip/tooltip.css';
import './slider.css';

export interface SliderRef {
  focus: () => void;
  blur: () => void;
}

export type SliderSemanticPart =
  | 'root'
  | 'tracks'
  | 'track'
  | 'rail'
  | 'handle';

export type SliderMarkObj = {
  style?: CSSProperties;
  label?: ReactNode;
};
export type SliderMarks = Record<string | number, ReactNode | SliderMarkObj>;
export type Formatter = ((value?: number) => ReactNode) | null;

export interface SliderRangeConfig {
  draggableTrack?: boolean;
  editable?: boolean;
  minCount?: number;
  maxCount?: number;
}

export interface SliderTooltipProps
  extends Omit<TooltipProps, 'children' | 'title' | 'placement'> {
  prefixCls?: string;
  placement?:
    | 'top'
    | 'topLeft'
    | 'topRight'
    | 'bottom'
    | 'bottomLeft'
    | 'bottomRight'
    | 'left'
    | 'leftTop'
    | 'leftBottom'
    | 'right'
    | 'rightTop'
    | 'rightBottom';
  getPopupContainer?: (trigger: HTMLElement) => HTMLElement;
  formatter?: Formatter;
  autoAdjustOverflow?: boolean;
}

export interface SliderHandleRenderInfo {
  value: number;
  dragging: boolean;
  index: number;
}

export interface SliderBaseProps
  extends Pick<
    AriaAttributes,
    'aria-label' | 'aria-labelledby' | 'aria-describedby'
  > {
  prefixCls?: string;
  rootClassName?: string;
  className?: string;
  style?: CSSProperties;
  min?: number;
  max?: number;
  step?: number | null;
  marks?: SliderMarks;
  dots?: boolean;
  included?: boolean;
  disabled?: boolean | boolean[];
  keyboard?: boolean;
  reverse?: boolean;
  vertical?: boolean;
  orientation?: 'horizontal' | 'vertical';
  direction?: 'ltr' | 'rtl';
  autoFocus?: boolean;
  onBlur?: React.FocusEventHandler<HTMLDivElement>;
  tabIndex?: number | number[];
  pushable?: boolean | number;
  ariaLabelForHandle?: string | string[];
  ariaLabelledByForHandle?: string | string[];
  ariaDescribedByForHandle?: string | string[];
  ariaValueTextFormatterForHandle?:
    | ((value: number) => string)
    | ((value: number) => string)[];
  handleRender?: (
    origin: ReactElement,
    info: SliderHandleRenderInfo,
  ) => ReactElement;
  onBeforeChange?: (value: number | number[]) => void;
  tooltip?: SliderTooltipProps;
  classNames?:
    | SemanticClassNames<SliderSemanticPart>
    | ((info: {
        props: SliderProps;
      }) => SemanticClassNames<SliderSemanticPart>);
  styles?:
    | SemanticStyles<SliderSemanticPart>
    | ((info: { props: SliderProps }) => SemanticStyles<SliderSemanticPart>);
}

export interface SliderSingleProps extends SliderBaseProps {
  range?: false;
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  onAfterChange?: (value: number) => void;
  onChangeComplete?: (value: number) => void;
}

export interface SliderRangeProps extends SliderBaseProps {
  range: true | SliderRangeConfig;
  value?: number[];
  defaultValue?: number[];
  onChange?: (value: number[]) => void;
  onAfterChange?: (value: number[]) => void;
  onChangeComplete?: (value: number[]) => void;
}

export type SliderProps = SliderSingleProps | SliderRangeProps;

function SliderTip({
  children,
  value,
  dragging,
  disabled,
  vertical,
  direction,
  options,
}: {
  children: ReactElement;
  value: number;
  dragging: boolean;
  disabled: boolean;
  vertical: boolean;
  direction: 'ltr' | 'rtl';
  options: SliderTooltipProps;
}) {
  const [trigger, setTrigger] = useState<HTMLElement | null>(null);
  const [active, setActive] = useState(options.defaultOpen ?? false);
  const pointerDriven = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  useEffect(() => () => clearTimeout(closeTimer.current), []);
  const {
    formatter,
    open,
    placement = vertical ? (direction === 'rtl' ? 'left' : 'right') : 'top',
    getPopupContainer,
    autoAdjustOverflow = true,
    arrow = true,
    prefixCls,
    className,
    classNames,
    styles,
    style,
    color,
    mouseEnterDelay = 0.1,
    mouseLeaveDelay = 0.1,
    onOpenChange,
    defaultOpen,
  } = options;
  const latestOpenChange = useCommittedRef(onOpenChange);
  const title =
    formatter === null ? null : formatter ? formatter(value) : String(value);
  const side = placement.startsWith('top')
    ? 'top'
    : placement.startsWith('bottom')
      ? 'bottom'
      : placement.startsWith('left')
        ? 'left'
        : 'right';
  const align =
    placement.endsWith('Left') || placement.endsWith('Top')
      ? 'start'
      : placement.endsWith('Right') || placement.endsWith('Bottom')
        ? 'end'
        : 'center';
  const visible =
    title != null &&
    typeof title !== 'boolean' &&
    title !== '' &&
    (open ?? (!disabled && (dragging || active)));
  return (
    <TooltipPrimitive.Provider delayDuration={mouseEnterDelay * 1000}>
      <TooltipPrimitive.Root
        defaultOpen={defaultOpen}
        open={visible}
        onOpenChange={(next) => {
          clearTimeout(closeTimer.current);
          const update = () => {
            setActive(next);
            latestOpenChange.current?.(next);
          };
          if (!next && pointerDriven.current && mouseLeaveDelay > 0)
            closeTimer.current = setTimeout(update, mouseLeaveDelay * 1000);
          else update();
        }}
      >
        <TooltipPrimitive.Trigger
          asChild
          ref={setTrigger}
          onPointerEnter={() => {
            pointerDriven.current = true;
            clearTimeout(closeTimer.current);
          }}
          onBlur={() => {
            pointerDriven.current = false;
          }}
        >
          {children}
        </TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal
          container={
            trigger && getPopupContainer
              ? getPopupContainer(trigger)
              : undefined
          }
        >
          <TaoPortalScope direction={direction}>
            <TooltipPrimitive.Content
              data-tao-tooltip-content=""
              side={side}
              align={align}
              sideOffset={8}
              avoidCollisions={autoAdjustOverflow}
              updatePositionStrategy="always"
              onEscapeKeyDown={() => {
                pointerDriven.current = false;
              }}
              onPointerDownOutside={() => {
                pointerDriven.current = false;
              }}
              className={cx(prefixCls, classNames?.content, className)}
              style={{
                ...(color ? { backgroundColor: color } : {}),
                ...styles?.content,
                ...style,
              }}
            >
              {title}
              {arrow && (
                <TooltipPrimitive.Arrow asChild>
                  <span
                    data-tao-tooltip-arrow=""
                    className={classNames?.arrow}
                    style={{
                      ...(color
                        ? ({ '--tao-tooltip-arrow-bg': color } as CSSProperties)
                        : {}),
                      ...styles?.arrow,
                    }}
                  />
                </TooltipPrimitive.Arrow>
              )}
            </TooltipPrimitive.Content>
          </TaoPortalScope>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}

function getPrecision(value: number): number {
  const [base, exponent = '0'] = String(value).split('e');
  return Math.max(0, (base.split('.')[1]?.length ?? 0) - Number(exponent));
}

interface SliderDrag {
  pointerId: number;
  origin: number;
  index: number | null;
  active: number | null;
  initial: number[];
  current: number[];
  remove: boolean;
}

function toArrayValue(
  raw: number | number[] | undefined,
  isRange: boolean,
  min: number,
): number[] {
  if (Array.isArray(raw)) return raw.length ? [...raw] : [min, min];
  if (typeof raw === 'number') return isRange ? [min, raw] : [raw];
  return isRange ? [min, min] : [min];
}

function pickAt<T>(value: T | T[] | undefined, index: number): T | undefined {
  return Array.isArray(value) ? value[index] : value;
}

export const Slider = forwardRef<SliderRef, SliderProps>((props, ref) => {
  const {
    prefixCls = 'tao-slider',
    classNames,
    styles,
    rootClassName,
    className,
    style,
    min = 0,
    max = 100,
    step = 1,
    marks,
    dots = false,
    included = true,
    orientation,
    vertical = false,
    direction: directionProp,
    disabled,
    keyboard = true,
    pushable = false,
    autoFocus,
    tooltip = {},
    handleRender,
    reverse = false,
    range = false,
    tabIndex = 0,
    ariaLabelForHandle,
    ariaLabelledByForHandle,
    ariaDescribedByForHandle,
    ariaValueTextFormatterForHandle,
    onBeforeChange,
    onChange,
    onAfterChange,
    onChangeComplete,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
  } = props;

  const [direction, directionRef] = useTaoDirection(directionProp);
  const config = useTaoConfig();
  const resolvedDisabled = disabled ?? config.disabled;
  const resolvedVertical = orientation ? orientation === 'vertical' : vertical;
  if (!Number.isFinite(min) || !Number.isFinite(max) || max < min)
    throw new RangeError('Slider requires finite bounds with min <= max');
  if (step !== null && (!Number.isFinite(step) || step <= 0))
    throw new RangeError(
      'Slider step must be a positive finite number or null',
    );
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const isRange = Boolean(range);
  const editableRange = typeof range === 'object' && !!range.editable;
  const minCount =
    typeof range === 'object' && range.minCount !== undefined
      ? range.minCount
      : 0;
  const effectiveReverse =
    direction === 'rtl' && !resolvedVertical ? !reverse : reverse;

  const mergedProps = {
    ...props,
    disabled: resolvedDisabled,
    vertical: resolvedVertical,
  };
  const classes =
    typeof classNames === 'function'
      ? classNames({ props: mergedProps })
      : classNames;
  const semanticStyles =
    typeof styles === 'function' ? styles({ props: mergedProps }) : styles;

  const isHandleDisabled = (index: number) =>
    Array.isArray(resolvedDisabled)
      ? !!resolvedDisabled[index]
      : !!resolvedDisabled;
  const controlled = 'value' in props;
  const [innerValues, setInnerValues] = useState<number[]>(() =>
    toArrayValue(props.defaultValue, isRange, min),
  );
  const raw = controlled
    ? toArrayValue(props.value, isRange, min)
    : innerValues;
  const values = raw.map(clamp).sort((a, b) => a - b);
  const allDisabled = values.every((_, i) => isHandleDisabled(i));

  const [drag, setDrag] = useState<SliderDrag | null>(null);
  const draggingIndex = drag?.active;
  const locked = values.some((_, i) => isHandleDisabled(i));
  const canRemove = (index: number) =>
    values.length > Math.max(1, minCount) &&
    !values.some((_, i) => i > index && isHandleDisabled(i));
  if (drag && (drag.index === null ? locked : isHandleDisabled(drag.index)))
    setDrag(null);
  const pendingKeyChange = useRef<{
    index: number;
    key: string;
    next: number[];
  } | null>(null);
  const handleRefs = useRef<(HTMLDivElement | null)[]>([]);

  useNativeFormReset(
    () => handleRefs.current[0]?.closest('form'),
    () => {
      setDrag(null);
      pendingKeyChange.current = null;
      if (!controlled)
        setInnerValues(toArrayValue(props.defaultValue, isRange, min));
    },
  );

  const focusHandle = useCallback(
    () =>
      handleRefs.current
        .find((node) => node?.getAttribute('aria-disabled') === 'false')
        ?.focus(),
    [],
  );
  const initialFocus = useRef(autoFocus);
  useEffect(() => {
    if (initialFocus.current) focusHandle();
  }, [focusHandle]);

  useImperativeHandle(
    ref,
    () => ({
      focus: focusHandle,
      blur: () => {
        for (const el of handleRefs.current) el?.blur();
      },
    }),
    [focusHandle],
  );

  const markKeys = useMemo(
    () =>
      marks
        ? Object.keys(marks)
            .map(Number)
            .filter((n) => !Number.isNaN(n) && n >= min && n <= max)
            .sort((a, b) => a - b)
        : [],
    [marks, min, max],
  );

  const markPrecision = useMemo(
    () =>
      markKeys.reduce(
        (digits, value) => Math.max(digits, getPrecision(value)),
        0,
      ),
    [markKeys],
  );
  const precision = Math.max(
    getPrecision(min),
    getPrecision(max),
    getPrecision(step ?? 0),
    markPrecision,
  );
  const round = useCallback(
    (n: number) => (precision > 100 ? n : Number(n.toFixed(precision))),
    [precision],
  );
  const clampAndSnap = (raw: number): number => {
    const clamped = clamp(raw);
    if (step === null) {
      if (!markKeys.length) return clamped;
      return markKeys.reduce((best, candidate) =>
        Math.abs(candidate - clamped) < Math.abs(best - clamped)
          ? candidate
          : best,
      );
    }
    const snapped = Math.round((clamped - min) / step) * step + min;
    return clamp(round(snapped));
  };

  const emit = (
    cb: ((v: number | number[]) => void) | undefined,
    next: number[],
  ) => {
    if (!cb) return;
    cb(isRange ? [...next] : next[0]!);
  };

  const updateValues = (
    next: number[],
    options: { fireBefore?: boolean; fireComplete?: boolean } = {},
  ) => {
    const prev = drag?.current ?? values;
    if (options.fireBefore) {
      emit(onBeforeChange, prev);
    }
    const changed =
      next.length !== prev.length || next.some((v, i) => v !== prev[i]);
    if (!changed) return false;
    pendingKeyChange.current = null;
    if (!controlled) setInnerValues(next);
    emit(onChange as (v: number | number[]) => void, next);
    if (options.fireComplete) {
      emit(onAfterChange as (v: number | number[]) => void, next);
      emit(onChangeComplete as (v: number | number[]) => void, next);
    }
    return true;
  };

  const nearestHandle = (target: number) => {
    let index = -1;
    let distance = Infinity;
    values.forEach((value, i) => {
      if (isHandleDisabled(i)) return;
      const delta = Math.abs(value - target);
      if (delta < distance) {
        distance = delta;
        index = i;
      }
    });
    return index;
  };

  const adjacentValue = (value: number, direction: number) => {
    const gap = typeof pushable === 'number' ? pushable : step;
    if (step === null && markKeys.length) {
      const allowed = (mark: number) =>
        gap === null
          ? direction * (mark - value) > 0
          : round(direction * (mark - value)) >= gap;
      return direction > 0
        ? markKeys.find(allowed)
        : [...markKeys].reverse().find(allowed);
    }
    const distance =
      step && gap != null ? Math.ceil(gap / step) * step : (gap ?? 0);
    return round(value + direction * distance);
  };

  const moveHandle = (initial: number[], index: number, target: number) => {
    const next = [...initial];
    if (pushable !== false && isRange) {
      const direction = target >= initial[index] ? 1 : -1;
      const end = direction > 0 ? next.length - 1 : 0;
      // Reserve room for the following handles before pushing any of them.
      let limit = direction > 0 ? max : min;
      if (step === null && markKeys.length)
        limit = direction > 0 ? markKeys[markKeys.length - 1] : markKeys[0];
      for (let i = end; i !== index; i -= direction) {
        const bound = adjacentValue(
          isHandleDisabled(i) ? initial[i] : limit,
          -direction,
        );
        if (bound === undefined || bound < min || bound > max)
          return { next, active: index };
        limit = bound;
      }
      if (direction * (limit - initial[index]) < 0)
        return { next, active: index };
      next[index] =
        direction > 0 ? Math.min(target, limit) : Math.max(target, limit);
      for (let i = index; i !== end; i += direction) {
        const required = adjacentValue(next[i], direction);
        if (
          required === undefined ||
          direction * (next[i + direction] - required) >= 0
        )
          break;
        next[i + direction] = required;
      }
      return { next, active: index };
    }
    // Keep disabled values at their original indices, even when crossing.
    for (let i = 0; i < initial.length; i++) {
      if (!isHandleDisabled(i)) continue;
      target =
        i < index ? Math.max(target, initial[i]) : Math.min(target, initial[i]);
    }
    next[index] = target;
    next.sort((a, b) => a - b);
    const active = next[index] === target ? index : next.indexOf(target);
    return { next, active };
  };

  const pointerValue = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const length = resolvedVertical ? rect.height : rect.width;
    if (!length) return min;
    const distance = resolvedVertical
      ? rect.bottom - event.clientY
      : event.clientX - rect.left;
    const ratio = distance / length;
    return min + (effectiveReverse ? 1 - ratio : ratio) * (max - min);
  };

  const handleRailPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (allDisabled || drag || event.button !== 0 || event.defaultPrevented)
      return;
    const target = event.target as HTMLElement;
    if (!event.currentTarget.contains(target)) return;
    const origin = pointerValue(event);
    const value = clampAndSnap(origin);
    const handle = handleRefs.current.findIndex((node) =>
      node?.contains(target),
    );
    let index: number | null = handle;
    let next = values;
    if (handle >= 0) {
      if (isHandleDisabled(handle)) return;
    } else if (
      typeof range === 'object' &&
      range.draggableTrack &&
      target.closest('.tao-slider-track-slot')
    ) {
      if (locked) return;
      index = null;
    } else if (typeof range === 'object' && range.editable) {
      if (
        values.length >= (range.maxCount ?? Infinity) ||
        values.includes(value)
      )
        return;
      next = [...values, value].sort((a, b) => a - b);
      const insertion = next.indexOf(value);
      if (values.some((_, i) => i >= insertion && isHandleDisabled(i))) return;
      index = insertion;
    } else {
      const moved = moveHandle(values, nearestHandle(value), value);
      index = moved.active;
      next = moved.next;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    pendingKeyChange.current = null;
    setDrag({
      pointerId: event.pointerId,
      origin,
      index,
      active: index,
      initial: next,
      current: next,
      remove: false,
    });
    updateValues(next, { fireBefore: true });
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const { initial, origin, index } = drag;
    const delta = pointerValue(event) - origin;
    let next: number[];
    let active: number | null = null;
    let remove = false;
    if (index === null && step === null && markKeys.length) {
      const marks = new Set(markKeys);
      let shift = 0;
      for (const mark of markKeys) {
        const distance = mark - initial[0];
        if (Math.abs(distance - delta) >= Math.abs(shift - delta)) continue;
        if (initial.every((v) => marks.has(round(v + distance))))
          shift = distance;
      }
      next = initial.map((v) => round(v + shift));
    } else if (index === null) {
      const last = initial[initial.length - 1];
      const shift = Math.min(
        max - last,
        Math.max(
          min - initial[0],
          clampAndSnap(initial[0] + delta) - initial[0],
        ),
      );
      next = initial.map((v) => round(v + shift));
    } else {
      const rect = event.currentTarget.getBoundingClientRect();
      const away = resolvedVertical
        ? Math.max(rect.left - event.clientX, event.clientX - rect.right)
        : Math.max(rect.top - event.clientY, event.clientY - rect.bottom);
      remove = editableRange && canRemove(index) && away > 24;
      ({ next, active } = moveHandle(
        initial,
        index,
        clampAndSnap(initial[index] + delta),
      ));
    }
    setDrag({ ...drag, current: next, active, remove });
    updateValues(next);
  };

  const endPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    setDrag(null);
    if (event.type !== 'pointerup') return;
    let next = drag.current;
    if (drag.remove) {
      next = drag.initial.filter((_, i) => i !== drag.index);
      updateValues(next);
    }
    emit(onAfterChange as (v: number | number[]) => void, next);
    emit(onChangeComplete as (v: number | number[]) => void, next);
  };

  const stepFromValue = (current: number, deltaDir: 1 | -1): number => {
    if (step === null) {
      if (!markKeys.length) return current;
      const idx = markKeys.findIndex((k) => k >= current);
      if (deltaDir > 0) {
        if (idx < 0) return markKeys[markKeys.length - 1]!;
        return markKeys[idx] === current
          ? (markKeys[Math.min(markKeys.length - 1, idx + 1)] ?? current)
          : markKeys[idx]!;
      }
      const prevMark = [...markKeys].reverse().find((k) => k < current);
      return prevMark ?? markKeys[0]!;
    }
    return clampAndSnap(current + deltaDir * step);
  };

  const handleKeyDown = (
    event: KeyboardEvent<HTMLDivElement>,
    index: number,
  ) => {
    if (isHandleDisabled(index) || keyboard === false) return;
    const code = event.keyCode || event.which;
    const key = event.key;

    if (
      editableRange &&
      (key === 'Delete' || key === 'Backspace' || code === 46 || code === 8)
    ) {
      event.preventDefault();
      if (!canRemove(index)) return;
      const next = values.filter((_, i) => i !== index);
      updateValues(next, { fireBefore: true, fireComplete: true });
      return;
    }

    let targetVal: number | null = null;
    const dirFactor: 1 | -1 = effectiveReverse ? -1 : 1;
    if (
      key === 'ArrowRight' ||
      code === 39 ||
      key === 'ArrowUp' ||
      code === 38
    ) {
      const sign: 1 | -1 =
        key === 'ArrowUp' || code === 38 ? (reverse ? -1 : 1) : dirFactor;
      targetVal = stepFromValue(values[index]!, sign);
    } else if (
      key === 'ArrowLeft' ||
      code === 37 ||
      key === 'ArrowDown' ||
      code === 40
    ) {
      const sign: 1 | -1 =
        key === 'ArrowDown' || code === 40
          ? reverse
            ? 1
            : -1
          : (-dirFactor as 1 | -1);
      targetVal = stepFromValue(values[index]!, sign);
    } else if (key === 'Home' || code === 36) {
      targetVal = step === null ? (markKeys[0] ?? min) : min;
    } else if (key === 'End' || code === 35) {
      targetVal = step === null ? (markKeys.at(-1) ?? max) : max;
    } else if (key === 'PageUp' || code === 33) {
      targetVal =
        step === null
          ? stepFromValue(values[index], 1)
          : clampAndSnap(values[index] + step * 2);
    } else if (key === 'PageDown' || code === 34) {
      targetVal =
        step === null
          ? stepFromValue(values[index], -1)
          : clampAndSnap(values[index] - step * 2);
    }

    if (targetVal === null) return;
    event.preventDefault();
    const { next } = moveHandle(values, index, targetVal);
    const didChange = updateValues(next, { fireBefore: true });
    if (didChange) pendingKeyChange.current = { index, key, next };
  };

  const finishKeyboardChange = (index: number, key?: string) => {
    const pending = pendingKeyChange.current;
    if (
      !pending ||
      pending.index !== index ||
      (key !== undefined && key !== pending.key)
    )
      return;
    pendingKeyChange.current = null;
    if (isHandleDisabled(index) || keyboard === false) return;
    const { next } = pending;
    emit(onAfterChange as (v: number | number[]) => void, next);
    emit(onChangeComplete as (v: number | number[]) => void, next);
  };

  const toPercent = (v: number) =>
    max === min ? 0 : ((v - min) / (max - min)) * 100;

  const trackStart = isRange ? Math.min(...values) : min;
  const trackEnd = isRange ? Math.max(...values) : (values[0] ?? min);
  const startPct = toPercent(trackStart);
  const endPct = toPercent(trackEnd);

  const posStyle = (pct: number): CSSProperties =>
    resolvedVertical
      ? effectiveReverse
        ? { top: `${pct}%`, transform: 'translateY(-50%)' }
        : { bottom: `${pct}%`, transform: 'translateY(50%)' }
      : effectiveReverse
        ? { right: `${pct}%`, transform: 'translateX(50%)' }
        : { left: `${pct}%`, transform: 'translateX(-50%)' };

  const trackStyle: CSSProperties = resolvedVertical
    ? effectiveReverse
      ? { top: `${startPct}%`, height: `${endPct - startPct}%` }
      : { bottom: `${startPct}%`, height: `${endPct - startPct}%` }
    : effectiveReverse
      ? { right: `${startPct}%`, width: `${endPct - startPct}%` }
      : { left: `${startPct}%`, width: `${endPct - startPct}%` };

  const dotPoints = useMemo(() => {
    if (dots && step && step > 0) {
      const list: number[] = [];
      const count = Math.round((max - min) / step);
      for (let i = 0; i <= count; i++) {
        const value = round(min + i * step);
        if (value <= max) list.push(value);
      }
      return list;
    }
    return markKeys;
  }, [dots, markKeys, max, min, step, round]);

  return (
    <div
      ref={directionRef}
      data-tao-slider=""
      onBlur={props.onBlur}
      data-tao-vertical={resolvedVertical ? '' : undefined}
      data-tao-disabled={allDisabled ? '' : undefined}
      dir={direction}
    >
      <div
        className={cx(
          prefixCls,
          resolvedVertical && `${prefixCls}-vertical`,
          allDisabled && `${prefixCls}-disabled`,
          marks && `${prefixCls}-with-marks`,
          classes?.root,
          rootClassName,
          className,
        )}
        style={{ ...semanticStyles?.root, ...style }}
        onPointerDown={handleRailPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onLostPointerCapture={endPointer}
      >
        <div
          className={cx(
            `${prefixCls}-rail`,
            'tao-slider-rail-slot',
            classes?.rail,
          )}
          style={semanticStyles?.rail}
        />

        {included && (
          <div
            className={cx(
              `${prefixCls}-track`,
              'tao-slider-track-slot',
              classes?.track,
            )}
            style={{ ...trackStyle, ...semanticStyles?.track }}
          />
        )}

        {dotPoints.length > 0 && (
          <div className={`${prefixCls}-step`}>
            {dotPoints.map((pt) => {
              const active = included && pt >= trackStart && pt <= trackEnd;
              return (
                <span
                  key={pt}
                  className={cx(
                    `${prefixCls}-dot`,
                    active && `${prefixCls}-dot-active`,
                  )}
                  style={posStyle(toPercent(pt))}
                />
              );
            })}
          </div>
        )}

        {values.map((val, index) => {
          const handleKey = `handle-${index}`;
          const hDisabled = isHandleDisabled(index);
          const hTabIndex = pickAt(tabIndex, index) ?? 0;
          const label =
            pickAt(ariaLabelForHandle, index) ?? ariaLabel ?? undefined;
          const labelledBy =
            pickAt(ariaLabelledByForHandle, index) ??
            ariaLabelledBy ??
            undefined;
          const describedBy =
            pickAt(ariaDescribedByForHandle, index) ??
            ariaDescribedBy ??
            undefined;
          const valueTextFn = pickAt(ariaValueTextFormatterForHandle, index);

          const baseHandle = (
            <div
              key={handleKey}
              ref={(el) => {
                handleRefs.current[index] = el;
              }}
              role="slider"
              tabIndex={hDisabled ? undefined : hTabIndex}
              aria-valuemin={min}
              aria-valuemax={max}
              aria-valuenow={val}
              aria-disabled={hDisabled}
              aria-orientation={resolvedVertical ? 'vertical' : 'horizontal'}
              aria-label={label}
              aria-labelledby={labelledBy}
              aria-describedby={describedBy}
              aria-valuetext={valueTextFn ? valueTextFn(val) : undefined}
              className={cx(
                `${prefixCls}-handle`,
                draggingIndex === index && `${prefixCls}-handle-dragging`,
                draggingIndex === index &&
                  drag?.remove &&
                  `${prefixCls}-handle-dragging-delete`,
                'tao-slider-handle-slot',
                classes?.handle,
              )}
              style={{ ...posStyle(toPercent(val)), ...semanticStyles?.handle }}
              onKeyDown={(event) => handleKeyDown(event, index)}
              onKeyUp={(event) => finishKeyboardChange(index, event.key)}
              onBlur={() => finishKeyboardChange(index)}
            />
          );

          const info: SliderHandleRenderInfo = {
            value: val,
            dragging: draggingIndex === index,
            index,
          };
          const node = handleRender
            ? handleRender(baseHandle, info)
            : baseHandle;

          return (
            <SliderTip
              key={handleKey}
              value={val}
              dragging={draggingIndex === index}
              disabled={hDisabled}
              vertical={resolvedVertical}
              direction={direction}
              options={tooltip}
            >
              {node}
            </SliderTip>
          );
        })}

        {marks && markKeys.length > 0 && (
          <div className={`${prefixCls}-mark`}>
            {markKeys.map((pt) => {
              const rawMark = marks[pt];
              const isObj =
                typeof rawMark === 'object' &&
                rawMark !== null &&
                'label' in rawMark;
              const markLabel = isObj
                ? (rawMark as SliderMarkObj).label
                : (rawMark as ReactNode);
              const markStyle = isObj
                ? (rawMark as SliderMarkObj).style
                : undefined;
              const active = included && pt >= trackStart && pt <= trackEnd;
              return (
                <span
                  key={pt}
                  className={cx(
                    `${prefixCls}-mark-text`,
                    active && `${prefixCls}-mark-text-active`,
                  )}
                  style={{ ...posStyle(toPercent(pt)), ...markStyle }}
                  onPointerDown={(event) => event.stopPropagation()}
                  onMouseDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation();
                    if (allDisabled) return;
                    const { next } = moveHandle(values, nearestHandle(pt), pt);
                    updateValues(next, {
                      fireBefore: true,
                      fireComplete: true,
                    });
                  }}
                >
                  {markLabel}
                </span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
});
Slider.displayName = 'Slider';
