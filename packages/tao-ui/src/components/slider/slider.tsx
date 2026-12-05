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

function getPrecision(step: number | null): number {
  if (!step) return 0;
  const str = String(step);
  const dot = str.indexOf('.');
  return dot >= 0 ? str.length - dot - 1 : 0;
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

  const allDisabled = Array.isArray(resolvedDisabled)
    ? resolvedDisabled.every(Boolean)
    : !!resolvedDisabled;

  const controlled = 'value' in props && props.value !== undefined;
  const [innerValues, setInnerValues] = useState<number[]>(() =>
    toArrayValue(props.defaultValue, isRange, min),
  );
  const values = controlled
    ? toArrayValue(props.value, isRange, min)
    : innerValues;

  const valuesRef = useRef(values);
  valuesRef.current = values;

  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const keyDirty = useRef(false);
  const railRef = useRef<HTMLDivElement>(null);
  const handleRefs = useRef<(HTMLDivElement | null)[]>([]);

  useImperativeHandle(
    ref,
    () => ({
      focus: () => handleRefs.current[0]?.focus(),
      blur: () => {
        for (const el of handleRefs.current) el?.blur();
      },
    }),
    [],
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

  const clampAndSnap = (raw: number): number => {
    const clamped = Math.min(max, Math.max(min, raw));
    if (step === null) {
      if (!markKeys.length) return clamped;
      return markKeys.reduce((best, candidate) =>
        Math.abs(candidate - clamped) < Math.abs(best - clamped)
          ? candidate
          : best,
      );
    }
    const precision = getPrecision(step);
    const snapped = Math.round((clamped - min) / step) * step + min;
    const bounded = Math.min(max, Math.max(min, snapped));
    return Number(bounded.toFixed(precision));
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
    const prev = valuesRef.current;
    if (options.fireBefore) {
      emit(onBeforeChange, prev);
    }
    const changed =
      next.length !== prev.length || next.some((v, i) => v !== prev[i]);
    if (!changed) return false;
    if (!controlled) setInnerValues(next);
    valuesRef.current = next;
    emit(onChange as (v: number | number[]) => void, next);
    if (options.fireComplete) {
      emit(onAfterChange as (v: number | number[]) => void, next);
      emit(onChangeComplete as (v: number | number[]) => void, next);
    }
    return true;
  };

  const isHandleDisabled = (index: number) =>
    Array.isArray(resolvedDisabled)
      ? !!resolvedDisabled[index]
      : !!resolvedDisabled;

  const clientToValue = (clientX: number, clientY: number) => {
    const rect = railRef.current?.getBoundingClientRect();
    if (!rect || (resolvedVertical ? rect.height : rect.width) <= 0) {
      return min;
    }
    let ratio = resolvedVertical
      ? (rect.bottom - clientY) / rect.height
      : (clientX - rect.left) / rect.width;
    if (effectiveReverse) ratio = 1 - ratio;
    return clampAndSnap(min + ratio * (max - min));
  };

  const handleRailPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (allDisabled) return;
    const targetVal = clientToValue(event.clientX, event.clientY);
    // Find nearest enabled handle
    let bestIdx = -1;
    let bestDist = Infinity;
    values.forEach((v, i) => {
      if (isHandleDisabled(i)) return;
      const dist = Math.abs(v - targetVal);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    });
    if (bestIdx < 0) return;
    const next = [...values];
    next[bestIdx] = targetVal;
    if (isRange) next.sort((a, b) => a - b);
    setDraggingIndex(bestIdx);
    updateValues(next, { fireBefore: true });

    const onMove = (moveEvent: PointerEvent) => {
      const movedVal = clientToValue(moveEvent.clientX, moveEvent.clientY);
      const updated = [...valuesRef.current];
      updated[bestIdx] = movedVal;
      if (isRange) updated.sort((a, b) => a - b);
      updateValues(updated);
    };
    const onUp = () => {
      setDraggingIndex(null);
      emit(onAfterChange as (v: number | number[]) => void, valuesRef.current);
      emit(
        onChangeComplete as (v: number | number[]) => void,
        valuesRef.current,
      );
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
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
      if (values.length <= Math.max(1, minCount)) return;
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
      targetVal = min;
    } else if (key === 'End' || code === 35) {
      targetVal = max;
    } else if (key === 'PageUp' || code === 33) {
      targetVal = clampAndSnap(values[index]! + (step ?? 1) * 2);
    } else if (key === 'PageDown' || code === 34) {
      targetVal = clampAndSnap(values[index]! - (step ?? 1) * 2);
    }

    if (targetVal === null) return;
    event.preventDefault();
    const next = [...values];
    next[index] = targetVal;
    if (isRange) next.sort((a, b) => a - b);
    const didChange = updateValues(next, { fireBefore: true });
    if (didChange) keyDirty.current = true;
  };

  const handleKeyUp = (index: number) => {
    if (isHandleDisabled(index) || keyboard === false || !keyDirty.current) {
      return;
    }
    keyDirty.current = false;
    emit(onAfterChange as (v: number | number[]) => void, valuesRef.current);
    emit(onChangeComplete as (v: number | number[]) => void, valuesRef.current);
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
      for (let v = min; v <= max; v += step) list.push(v);
      return list;
    }
    return markKeys;
  }, [dots, markKeys, max, min, step]);

  return (
    <div
      ref={directionRef}
      data-tao-slider=""
      data-tao-vertical={resolvedVertical ? '' : undefined}
      data-tao-disabled={allDisabled ? '' : undefined}
      dir={direction}
    >
      <div
        ref={railRef}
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
                'tao-slider-handle-slot',
                classes?.handle,
              )}
              style={{ ...posStyle(toPercent(val)), ...semanticStyles?.handle }}
              onKeyDown={(event) => handleKeyDown(event, index)}
              onKeyUp={() => handleKeyUp(index)}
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
                  onMouseDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation();
                    if (allDisabled) return;
                    let bestIdx = 0;
                    let bestDist = Infinity;
                    values.forEach((v, i) => {
                      if (isHandleDisabled(i)) return;
                      const d = Math.abs(v - pt);
                      if (d < bestDist) {
                        bestDist = d;
                        bestIdx = i;
                      }
                    });
                    if (isHandleDisabled(bestIdx)) return;
                    const next = [...values];
                    next[bestIdx] = pt;
                    if (isRange) next.sort((a, b) => a - b);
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
