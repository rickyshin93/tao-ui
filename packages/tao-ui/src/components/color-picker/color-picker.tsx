import * as Popover from '@radix-ui/react-popover';
import {
  type ComponentPropsWithoutRef,
  cloneElement,
  createContext,
  forwardRef,
  isValidElement,
  type PointerEvent,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useTaoConfig } from '../../provider/tao-context';
import { TaoPortalScope } from '../../provider/tao-provider';
import { fieldBlur } from '../../utils/field-blur';
import { asTriggerChild } from '../../utils/overlay';
import { cx } from '../../utils/semantic';
import { useNativeFormReset } from '../../utils/use-native-form-reset';
import { Button } from '../button/button';
import { Collapse } from '../collapse/collapse';
import { BaseInput as Input } from '../input/base-input';
import { Segmented } from '../segmented/segmented';
import { Select } from '../select/select';
import { Slider } from '../slider/slider';
import { Color, type ColorFormatType, type ModeType } from './color';
import { HsbPanel } from './color-panel';
import type { ColorPickerProps } from './color-picker-types';
import './color-picker.css';

export type {
  Color,
  ColorFormatType,
  ColorGenInput,
  ColorValueType,
  GradientColor,
  LineGradientType,
  ModeType,
} from './color';
export type * from './color-picker-types';

interface PanelState {
  props: ColorPickerProps;
  value: Color;
  active: number;
  setActive: (index: number) => void;
  format: ColorFormatType;
  setFormat: (format: ColorFormatType) => void;
  mode: ModeType;
  modes: ModeType[];
  setMode: (mode: ModeType) => void;
  change: (value: Color, complete?: boolean) => void;
  complete: (value: Color) => void;
  clear: () => void;
}
const PanelContext = createContext<PanelState>(null!);
const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

function colorKeys() {
  const counts = new Map<string, number>();
  return (value: string) => {
    const occurrence = counts.get(value) ?? 0;
    counts.set(value, occurrence + 1);
    return `${value}:${occurrence}`;
  };
}

function PickerPanel() {
  const fieldId = useId();
  const {
    locale: { messages },
  } = useTaoConfig();
  const keyForColor = colorKeys();
  const panel = useContext(PanelContext);
  const { value, active, props, mode, modes, setMode, format, setFormat } =
    panel;
  const stops = value.getColors(),
    activeIndex = Math.min(active, stops.length - 1);
  const selected = mode === 'gradient' ? stops[activeIndex].color : value;
  const hex = selected.toHexString();
  const [draft, setDraft] = useState(hex);
  const pendingStopColor = useRef<Color | null>(null);
  useEffect(() => setDraft(hex), [hex]);
  const replace = (next: Color) =>
    mode === 'gradient'
      ? new Color(
          stops.map((stop, index) => ({
            ...stop,
            color: index === activeIndex ? next : stop.color,
          })),
        )
      : next;
  const changeSelected = (next: Color, complete = true) =>
    panel.change(replace(next), complete);
  const numberInput = (
    channel: string,
    label: string,
    number: number,
    max: number,
    change: (value: number) => void,
    step = 1,
  ) => (
    <label data-tao-color-field="" htmlFor={`${fieldId}-${channel}`}>
      <span>{label}</span>
      <Input
        id={`${fieldId}-${channel}`}
        size="small"
        disabled={false}
        type="number"
        aria-label={label}
        min={0}
        max={max}
        step={step}
        value={number}
        onChange={(event) => {
          const parsed = Number(event.target.value);
          if (event.target.value !== '' && Number.isFinite(parsed))
            change(clamp(parsed, max));
        }}
      />
    </label>
  );
  const rgb = selected.toRgb(),
    hsb = selected.toHsb();
  return (
    <div data-tao-color-picker-controls="">
      {modes.length > 1 && (
        <Segmented<ModeType>
          aria-label={messages.colorMode}
          size="small"
          disabled={false}
          value={mode}
          onChange={setMode}
          options={[
            { value: 'single', label: messages.colorSingle },
            { value: 'gradient', label: messages.colorGradient },
          ]}
        />
      )}
      {mode === 'gradient' && (
        <div data-tao-color-stops="">
          <div
            data-tao-color-gradient=""
            style={{ background: value.toCssString() }}
          />
          <div data-tao-color-stop-list="">
            {stops.map((stop, index) => (
              <button
                key={keyForColor(`${stop.percent}:${stop.color.toCssString()}`)}
                type="button"
                aria-label={`${messages.colorStop} ${index + 1}`}
                aria-pressed={index === activeIndex}
                onClick={() => panel.setActive(index)}
                style={{ background: stop.color.toCssString() }}
              />
            ))}
            <Button
              variant="bare"
              disabled={false}
              type="button"
              aria-label={messages.addColorStop}
              onClick={() => {
                const added = { color: selected, percent: 50 };
                const next = [...stops, added].sort(
                  (a, b) => a.percent - b.percent,
                );
                panel.setActive(next.indexOf(added));
                panel.change(new Color(next));
              }}
            >
              +
            </Button>
            {stops.length > 2 && (
              <Button
                variant="bare"
                disabled={false}
                type="button"
                aria-label={messages.removeColorStop}
                onClick={() => {
                  panel.setActive(Math.max(0, activeIndex - 1));
                  panel.change(
                    new Color(
                      stops.filter((_, index) => index !== activeIndex),
                    ),
                  );
                }}
              >
                −
              </Button>
            )}
          </div>
          <div data-tao-color-stop-position="">
            <span>{messages.colorPosition}</span>
            <Slider
              ariaLabelForHandle={messages.colorStopPosition}
              disabled={false}
              min={0}
              max={100}
              value={stops[activeIndex].percent}
              tooltip={{ open: false }}
              onChange={(percent) => {
                const moved = {
                  ...stops[activeIndex],
                  percent,
                };
                const next = stops
                  .map((stop, index) => (index === activeIndex ? moved : stop))
                  .sort((a, b) => a.percent - b.percent);
                panel.setActive(next.indexOf(moved));
                const color = new Color(next);
                pendingStopColor.current = color;
                panel.change(color, false);
              }}
              onChangeComplete={() => {
                const color = pendingStopColor.current ?? value;
                pendingStopColor.current = null;
                panel.complete(color);
              }}
            />
            <span>{stops[activeIndex].percent}%</span>
          </div>
        </div>
      )}
      <HsbPanel
        value={selected}
        disabledAlpha={props.disabledAlpha}
        onChange={(next) => changeSelected(next, false)}
        onChangeComplete={(next) => panel.complete(replace(next))}
      />
      <div data-tao-color-inputs="">
        <Select
          aria-label={messages.colorFormat}
          mobileTitle={messages.colorFormat}
          size="small"
          style={{ width: '5.5em', flexShrink: 0 }}
          styles={{
            popup: { zIndex: 'calc(var(--tao-z-index-popup) + 10)' },
          }}
          value={format}
          disabled={props.disabledFormat ?? false}
          onChange={(next) => setFormat(next as ColorFormatType)}
          options={['hex', 'rgb', 'hsb'].map((item) => ({
            value: item,
            label: item.toUpperCase(),
          }))}
        />
        {format === 'hex' ? (
          <Input
            size="small"
            disabled={false}
            aria-label={messages.colorHex}
            value={draft}
            aria-invalid={
              !/^#?(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(
                draft,
              )
            }
            onChange={(event) => {
              setDraft(event.target.value);
              if (/^#?(?:[\da-f]{6}|[\da-f]{8})$/i.test(event.target.value))
                changeSelected(
                  new Color(`#${event.target.value.replace(/^#/, '')}`),
                );
            }}
            onBlur={(event) => {
              if (/^#?(?:[\da-f]{3}|[\da-f]{4})$/i.test(event.target.value)) {
                changeSelected(
                  new Color(`#${event.target.value.replace(/^#/, '')}`),
                );
              }
            }}
          />
        ) : format === 'rgb' ? (
          <>
            {numberInput('red', messages.colorRed, rgb.r, 255, (r) =>
              changeSelected(new Color({ ...rgb, r })),
            )}
            {numberInput('green', messages.colorGreen, rgb.g, 255, (g) =>
              changeSelected(new Color({ ...rgb, g })),
            )}
            {numberInput('blue', messages.colorBlue, rgb.b, 255, (b) =>
              changeSelected(new Color({ ...rgb, b })),
            )}
          </>
        ) : (
          <>
            {numberInput(
              'hue',
              messages.colorHue,
              Math.round(hsb.h),
              360,
              (h) => changeSelected(new Color({ ...hsb, h })),
            )}
            {numberInput(
              'saturation',
              messages.colorSaturation,
              Math.round(hsb.s * 100),
              100,
              (s) => changeSelected(new Color({ ...hsb, s: s / 100 })),
            )}
            {numberInput(
              'brightness',
              messages.colorBrightness,
              Math.round(hsb.b * 100),
              100,
              (b) => changeSelected(new Color({ ...hsb, b: b / 100 })),
            )}
          </>
        )}
        {!props.disabledAlpha &&
          numberInput(
            'alpha',
            messages.colorAlpha,
            Math.round(rgb.a * 100),
            100,
            (alpha) => changeSelected(new Color({ ...hsb, a: alpha / 100 })),
          )}
      </div>
      {props.allowClear && (
        <Button
          variant="ghost"
          size="small"
          disabled={false}
          data-tao-color-clear=""
          onClick={panel.clear}
        >
          {messages.clearColor}
        </Button>
      )}
    </div>
  );
}
function PresetsPanel() {
  const keyForColor = colorKeys();
  const { props, change } = useContext(PanelContext);
  const {
    locale: { messages },
  } = useTaoConfig();
  if (!props.presets?.length) return null;
  return (
    <div data-tao-color-presets="">
      <Collapse
        ghost
        disabled={false}
        size="small"
        defaultActiveKey={props.presets.flatMap((preset, index) =>
          (preset.defaultOpen ?? true) ? [String(preset.key ?? index)] : [],
        )}
        items={props.presets.map((preset, index) => ({
          key: String(preset.key ?? index),
          label: preset.label,
          children: (
            <div data-tao-color-swatches="">
              {preset.colors.map((value) => {
                const color = new Color(value);
                return (
                  <button
                    key={keyForColor(color.toCssString())}
                    type="button"
                    aria-label={`${messages.colorPreset} ${color.isGradient() ? color.toCssString() : color.toHexString()}`}
                    style={{ background: color.toCssString() }}
                    onClick={() => change(color)}
                  />
                );
              })}
            </div>
          ),
        }))}
      />
    </div>
  );
}
function opaque(value: Color) {
  return value.isGradient()
    ? new Color(
        value.getColors().map((stop) => ({
          ...stop,
          color: new Color({ ...stop.color.toHsb(), a: 1 }),
        })),
      )
    : new Color({ ...value.toHsb(), a: 1 });
}

const PickerSurface = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<'div'> & {
    'data-tao-keep-alive'?: boolean;
    'data-state'?: 'open' | 'closed';
  }
>(function PickerSurface(props, ref) {
  // Retain the editor without keeping a closed popup in Radix's dismissal stack.
  const hidden =
    props['data-tao-keep-alive'] && props['data-state'] === 'closed';
  return <div {...props} ref={hidden ? null : ref} />;
});

export function ColorPicker(props: ColorPickerProps) {
  const config = useTaoConfig();
  const defaultValue =
    props.defaultValue === undefined ? '#1677ff' : props.defaultValue;
  const [innerValue, setValue] = useState(() => new Color(defaultValue));
  const [innerOpen, setOpen] = useState(false),
    [innerFormat, setFormat] = useState<ColorFormatType>(
      props.defaultFormat ?? 'hex',
    );
  const [active, setActive] = useState(0),
    [triggerElement, setTriggerElement] = useState<HTMLSpanElement | null>(
      null,
    );
  const controlled = 'value' in props;
  const [innerMode, setMode] = useState<ModeType>(() =>
    (controlled ? new Color(props.value) : innerValue).isGradient()
      ? 'gradient'
      : ((Array.isArray(props.mode) ? props.mode[0] : props.mode) ?? 'single'),
  );
  const cachedGradient = useRef<Color | null>(null),
    hoverTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const popupRef = useRef<HTMLDivElement>(null);
  const keyboardOpening = useRef(false);
  const touchPointer = useRef(false);
  const configuredModes = props.mode
    ? Array.isArray(props.mode)
      ? props.mode
      : [props.mode]
    : ['single' as const];
  const modes = configuredModes.length ? configuredModes : ['single' as const];
  const mode = modes.includes(innerMode) ? innerMode : modes[0];
  const rawColor = controlled ? new Color(props.value) : innerValue;
  const isGradient = rawColor.isGradient();
  useEffect(() => {
    setMode(isGradient ? 'gradient' : 'single');
  }, [isGradient]);
  const value =
    mode === 'gradient' && !rawColor.isGradient() && !rawColor.cleared
      ? new Color([
          { color: rawColor, percent: 0 },
          { color: rawColor, percent: 100 },
        ])
      : rawColor;
  const panelValue =
    mode === 'gradient' && value.cleared
      ? new Color([
          { color: 'transparent', percent: 0 },
          { color: 'transparent', percent: 100 },
        ])
      : value;
  const format = props.format ?? innerFormat,
    disabled = props.disabled ?? config.disabled;
  const open = !disabled && (props.open ?? innerOpen);
  useEffect(() => {
    if (disabled && props.open === undefined) setOpen(false);
  }, [disabled, props.open]);
  useNativeFormReset(
    () => triggerElement?.closest('form'),
    () => {
      clearTimeout(hoverTimer.current);
      cachedGradient.current = null;
      if (!controlled) setValue(new Color(defaultValue));
      setActive(0);
      setOpen(false);
    },
  );
  const hoverEnabled = props.trigger === 'hover' && open;
  useEffect(() => {
    if (hoverEnabled) return () => clearTimeout(hoverTimer.current);
  }, [hoverEnabled]);
  const keepAlive = !(props.destroyOnHidden || props.destroyTooltipOnHide);
  const names =
    typeof props.classNames === 'function'
      ? props.classNames({ props })
      : props.classNames;
  const styles =
    typeof props.styles === 'function' ? props.styles({ props }) : props.styles;
  const { messages } = config.locale;
  const normalize = (next: Color) =>
    props.disabledAlpha && !next.cleared ? opaque(next) : next;
  const complete = (next: Color) =>
    props.onChangeComplete?.(new Color(normalize(next)));
  const change = (next: Color, finished = true) => {
    const color = normalize(next);
    if (!controlled) setValue(color);
    cachedGradient.current = null;
    props.onChange?.(new Color(color), color.toCssString());
    if (finished) complete(color);
  };
  const openChange = (next: boolean) => {
    if (next && disabled) return;
    if (props.open === undefined) setOpen(next);
    props.onOpenChange?.(next);
  };
  const latestOpenChange = useRef(openChange);
  useLayoutEffect(() => {
    latestOpenChange.current = openChange;
  });
  const enter = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    clearTimeout(hoverTimer.current);
    if (props.trigger === 'hover' && !open) {
      keyboardOpening.current = false;
      openChange(true);
    }
  };
  const leave = (event: PointerEvent) => {
    if (hoverEnabled && event.pointerType !== 'touch') {
      clearTimeout(hoverTimer.current);
      hoverTimer.current = setTimeout(
        () => latestOpenChange.current(false),
        100,
      );
    }
  };
  const panelState: PanelState = {
    props,
    value: panelValue,
    active,
    setActive,
    format,
    setFormat: (next) => {
      if (props.format === undefined) setFormat(next);
      if (format !== next) props.onFormatChange?.(next);
    },
    mode,
    modes,
    setMode: (next) => {
      setMode(next);
      setActive(0);
      const cached = value.isGradient() ? value : cachedGradient.current;
      change(
        next === 'single'
          ? value.getColors()[0].color
          : (cached ??
              new Color([
                { color: value, percent: 0 },
                { color: value, percent: 100 },
              ])),
      );
      cachedGradient.current = cached;
    },
    change,
    complete,
    clear: () => {
      change(new Color(null));
      props.onClear?.();
    },
  };
  const basicPanel = (
    <>
      <PickerPanel />
      <PresetsPanel />
    </>
  );
  const placement = props.placement ?? 'bottomLeft';
  const side = placement.startsWith('top')
    ? 'top'
    : placement.startsWith('left')
      ? 'left'
      : placement.startsWith('right')
        ? 'right'
        : 'bottom';
  const align =
    typeof props.arrow === 'object' && props.arrow.pointAtCenter
      ? 'center'
      : /Left|Top/.test(placement)
        ? 'start'
        : /Right|Bottom/.test(placement)
          ? 'end'
          : 'center';
  const text =
    typeof props.showText === 'function'
      ? props.showText(value)
      : value.cleared
        ? messages.colorTransparent
        : value.isGradient()
          ? messages.colorGradient
          : format === 'rgb'
            ? value.toRgbString()
            : format === 'hsb'
              ? value.toHsbString()
              : value.toHexString();
  const dataProps = Object.fromEntries(
    Object.entries(props).filter(([key]) => key.startsWith('data-')),
  );
  const defaultTrigger = (
    <button
      type="button"
      disabled={disabled}
      aria-label={`${messages.chooseColor} ${value.toHexString()}`}
    >
      <span data-tao-color-body="" className={names?.body} style={styles?.body}>
        <span
          data-tao-color-content=""
          className={names?.content}
          style={{ background: value.toCssString(), ...styles?.content }}
        />
      </span>
      {props.showText && (
        <span
          data-tao-color-description=""
          className={names?.description}
          style={styles?.description}
        >
          {text}
        </span>
      )}
    </button>
  );
  const customTrigger = isValidElement(props.children)
    ? asTriggerChild(props.children)
    : props.children;
  const trigger =
    disabled &&
    isValidElement<{ disabled?: boolean }>(customTrigger) &&
    (customTrigger.type === 'button' || customTrigger.type === Button)
      ? cloneElement(customTrigger, { disabled: true })
      : customTrigger;
  return (
    <span
      ref={setTriggerElement}
      data-tao-color-picker=""
      data-tao-size={
        props.size === 'middle' ? 'medium' : (props.size ?? config.size)
      }
      data-disabled={disabled || undefined}
      className={cx(names?.root, props.className, props.rootClassName)}
      style={{ ...styles?.root, ...props.style }}
      {...dataProps}
    >
      <Popover.Root open={open} onOpenChange={openChange}>
        <Popover.Trigger
          asChild
          onBlur={fieldBlur(props.onBlur, () => popupRef.current)}
          onPointerEnter={enter}
          onPointerLeave={leave}
          onPointerDown={(event) => {
            touchPointer.current = event.pointerType === 'touch';
          }}
          onClick={(event) => {
            const touch = touchPointer.current;
            touchPointer.current = false;
            if (
              disabled ||
              (props.trigger === 'hover' && event.detail !== 0 && !touch)
            )
              event.preventDefault();
            else if (!open) keyboardOpening.current = event.detail === 0;
          }}
        >
          {isValidElement(trigger) ? (
            trigger
          ) : trigger || trigger === 0 ? (
            <button type="button" disabled={disabled}>
              {trigger}
            </button>
          ) : (
            defaultTrigger
          )}
        </Popover.Trigger>
        <Popover.Portal
          container={
            triggerElement
              ? props.getPopupContainer?.(triggerElement)
              : undefined
          }
          forceMount={keepAlive || undefined}
        >
          <TaoPortalScope asChild>
            <Popover.Content
              asChild
              data-tao-color-popup=""
              ref={popupRef}
              onBlur={fieldBlur(props.onBlur, () => triggerElement)}
              data-tao-keep-alive={keepAlive || undefined}
              aria-label={messages.colorPicker}
              side={side}
              align={align}
              sideOffset={6}
              collisionPadding={12}
              avoidCollisions={props.autoAdjustOverflow ?? true}
              onPointerEnter={enter}
              onPointerLeave={leave}
              onInteractOutside={(event) => {
                if (!open) event.preventDefault();
              }}
              className={names?.popup?.root}
              style={{
                ...styles?.popup?.root,
                ...(open ? {} : { display: 'none' }),
              }}
              onOpenAutoFocus={(event) => {
                if (props.trigger === 'hover' && !keyboardOpening.current)
                  event.preventDefault();
                keyboardOpening.current = false;
              }}
            >
              <PickerSurface>
                <div
                  data-tao-color-container=""
                  className={names?.popup?.container}
                  style={{
                    ...styles?.popupOverlayInner,
                    ...styles?.popup?.container,
                  }}
                >
                  <PanelContext.Provider value={panelState}>
                    {props.panelRender
                      ? props.panelRender(basicPanel, {
                          components: {
                            Picker: PickerPanel,
                            Presets: PresetsPanel,
                          },
                        })
                      : basicPanel}
                  </PanelContext.Provider>
                </div>
                {props.arrow !== false && (
                  <Popover.Arrow data-tao-color-arrow="" />
                )}
              </PickerSurface>
            </Popover.Content>
          </TaoPortalScope>
        </Popover.Portal>
      </Popover.Root>
    </span>
  );
}
