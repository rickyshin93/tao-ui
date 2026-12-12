import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useRef,
} from 'react';
import { useTaoConfig } from '../../provider/tao-context';
import { Color } from './color';

type Hsba = { h: number; s: number; b: number; a: number };

/** Position of a pointer along an axis, as a 0..1 ratio of the element size. */
export function pointerRatio(client: number, start: number, size: number) {
  return size > 0 ? Math.min(1, Math.max(0, (client - start) / size)) : 0;
}

/** Saturation/brightness under a pointer inside the palette rectangle. */
export function paletteValue(
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  clientX: number,
  clientY: number,
) {
  return {
    s: pointerRatio(clientX, rect.left, rect.width),
    b: 1 - pointerRatio(clientY, rect.top, rect.height),
  };
}

/** Next value for a slider key, or undefined when the key is not handled. */
export function sliderKeyValue(
  key: string,
  shiftKey: boolean,
  value: number,
  max: number,
) {
  const step = shiftKey ? 10 : 1;
  const next =
    key === 'ArrowRight' || key === 'ArrowUp'
      ? value + step
      : key === 'ArrowLeft' || key === 'ArrowDown'
        ? value - step
        : key === 'PageUp'
          ? value + 10
          : key === 'PageDown'
            ? value - 10
            : key === 'Home'
              ? 0
              : key === 'End'
                ? max
                : undefined;
  return next === undefined ? undefined : Math.min(max, Math.max(0, next));
}

/** Saturation/brightness (0..100) after a palette arrow key. */
export function paletteKeyValue(
  key: string,
  shiftKey: boolean,
  s: number,
  b: number,
) {
  const step = shiftKey ? 10 : 1;
  const clamp = (value: number) => Math.min(100, Math.max(0, value));
  if (key === 'ArrowLeft' || key === 'ArrowRight')
    return { s: clamp(s + (key === 'ArrowRight' ? step : -step)), b };
  if (key === 'ArrowUp' || key === 'ArrowDown')
    return { s, b: clamp(b + (key === 'ArrowUp' ? step : -step)) };
  return undefined;
}

function useDrag(
  onPoint: (element: HTMLElement, event: PointerEvent) => void,
  onEnd: () => void,
) {
  const pointer = useRef<number | null>(null);
  const finish = (event: PointerEvent<HTMLElement>) => {
    if (pointer.current !== event.pointerId) return;
    pointer.current = null;
    onEnd();
  };
  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.button !== 0 || pointer.current !== null) return;
      event.preventDefault();
      pointer.current = event.pointerId;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      event.currentTarget
        .querySelector<HTMLElement>('[role="slider"]')
        ?.focus({ preventScroll: true });
      onPoint(event.currentTarget, event);
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      if (pointer.current === event.pointerId)
        onPoint(event.currentTarget, event);
    },
    onPointerUp: finish,
    onPointerCancel: finish,
    onLostPointerCapture: finish,
  };
}

function ChannelSlider({
  kind,
  label,
  value,
  max,
  track,
  thumb,
  onValue,
  onEnd,
}: {
  kind: 'hue' | 'alpha';
  label: string;
  value: number;
  max: number;
  track?: string;
  thumb: string;
  onValue: (value: number) => void;
  onEnd: () => void;
}) {
  const drag = useDrag((element, event) => {
    const rect = element.getBoundingClientRect();
    onValue(pointerRatio(event.clientX, rect.left, rect.width) * max);
  }, onEnd);
  return (
    <div
      data-tao-color-slider={kind}
      style={track ? ({ '--tao-color-track': track } as CSSProperties) : {}}
      {...drag}
    >
      <div
        data-tao-color-handle=""
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.round(value)}
        style={{ left: `${(value / max) * 100}%`, background: thumb }}
        onKeyDown={(event: KeyboardEvent) => {
          const next = sliderKeyValue(event.key, event.shiftKey, value, max);
          if (next === undefined) return;
          event.preventDefault();
          onValue(next);
        }}
        onKeyUp={onEnd}
      />
    </div>
  );
}

export interface HsbPanelProps {
  value: Color;
  disabledAlpha?: boolean;
  onChange: (value: Color) => void;
  onChangeComplete: (value: Color) => void;
}

/** Saturation/brightness palette with hue and alpha sliders. */
export function HsbPanel({
  value,
  disabledAlpha,
  onChange,
  onChangeComplete,
}: HsbPanelProps): ReactNode {
  const {
    locale: { messages },
  } = useTaoConfig();
  const hsb: Hsba = value.toHsb();
  const pending = useRef<Color | null>(null);
  const emit = (patch: Partial<Hsba>) => {
    const next = new Color({ ...hsb, ...patch });
    pending.current = next;
    onChange(next);
  };
  const end = () => {
    if (pending.current) onChangeComplete(pending.current);
    pending.current = null;
  };
  const palette = useDrag((element, event) => {
    emit(
      paletteValue(
        element.getBoundingClientRect(),
        event.clientX,
        event.clientY,
      ),
    );
  }, end);
  const { r, g, b } = value.toRgb();
  const opaque = `rgb(${r},${g},${b})`;
  const hue = `hsl(${hsb.h} 100% 50%)`;
  const saturation = Math.round(hsb.s * 100);
  const brightness = Math.round(hsb.b * 100);
  return (
    <div data-tao-color-panel="">
      <div
        data-tao-color-palette=""
        style={{ backgroundColor: hue }}
        {...palette}
      >
        <div
          data-tao-color-handle=""
          role="slider"
          tabIndex={0}
          aria-label={`${messages.colorSaturation} / ${messages.colorBrightness}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={saturation}
          aria-valuetext={`${messages.colorSaturation} ${saturation}%, ${messages.colorBrightness} ${brightness}%`}
          style={{
            left: `${hsb.s * 100}%`,
            top: `${(1 - hsb.b) * 100}%`,
            background: opaque,
          }}
          onKeyDown={(event) => {
            const next = paletteKeyValue(
              event.key,
              event.shiftKey,
              hsb.s * 100,
              hsb.b * 100,
            );
            if (!next) return;
            event.preventDefault();
            emit({ s: next.s / 100, b: next.b / 100 });
          }}
          onKeyUp={end}
        />
      </div>
      <div data-tao-color-slider-container="">
        <div data-tao-color-slider-group="">
          <ChannelSlider
            kind="hue"
            label={messages.colorHue}
            value={hsb.h}
            max={359}
            thumb={hue}
            onValue={(h) => emit({ h })}
            onEnd={end}
          />
          {!disabledAlpha && (
            <ChannelSlider
              kind="alpha"
              label={messages.colorAlpha}
              value={hsb.a * 100}
              max={100}
              track={`linear-gradient(to right, rgb(${r} ${g} ${b} / 0), ${opaque})`}
              thumb={value.toRgbString()}
              onValue={(alpha) => emit({ a: alpha / 100 })}
              onEnd={end}
            />
          )}
        </div>
        <div data-tao-color-block="">
          <span style={{ background: value.toRgbString() }} />
        </div>
      </div>
    </div>
  );
}
