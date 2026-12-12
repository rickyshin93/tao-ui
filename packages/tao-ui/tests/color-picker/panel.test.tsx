import { expect, rstest, test } from '@rstest/core';
import { fireEvent, render, screen } from '@testing-library/react';
import type { Color } from '../../src/components/color-picker/color';
import {
  paletteKeyValue,
  paletteValue,
  pointerRatio,
  sliderKeyValue,
} from '../../src/components/color-picker/color-panel';
import { ColorPicker } from '../../src/components/color-picker/color-picker';

const rect = { left: 10, top: 20, width: 200, height: 100 };

test('pointer geometry clamps to the element box', () => {
  expect(pointerRatio(110, 10, 200)).toBe(0.5);
  expect(pointerRatio(-50, 10, 200)).toBe(0);
  expect(pointerRatio(500, 10, 200)).toBe(1);
  expect(pointerRatio(10, 10, 0)).toBe(0);
  expect(paletteValue(rect, 60, 45)).toEqual({ s: 0.25, b: 0.75 });
  expect(paletteValue(rect, 0, 500)).toEqual({ s: 0, b: 0 });
});

test('slider and palette keys step, page and clamp', () => {
  expect(sliderKeyValue('ArrowRight', false, 10, 359)).toBe(11);
  expect(sliderKeyValue('ArrowDown', true, 10, 359)).toBe(0);
  expect(sliderKeyValue('PageUp', false, 355, 359)).toBe(359);
  expect(sliderKeyValue('Home', false, 40, 100)).toBe(0);
  expect(sliderKeyValue('End', false, 40, 100)).toBe(100);
  expect(sliderKeyValue('Enter', false, 40, 100)).toBeUndefined();
  expect(paletteKeyValue('ArrowRight', false, 50, 50)).toEqual({
    s: 51,
    b: 50,
  });
  expect(paletteKeyValue('ArrowDown', true, 50, 5)).toEqual({ s: 50, b: 0 });
  expect(paletteKeyValue('Home', false, 50, 50)).toBeUndefined();
});

function renderPicker(props: Parameters<typeof ColorPicker>[0] = {}) {
  const onChange = rstest.fn<(color: Color) => void>();
  const onChangeComplete = rstest.fn<(color: Color) => void>();
  render(
    <ColorPicker
      open
      defaultValue="#ff0000"
      onChange={onChange}
      onChangeComplete={onChangeComplete}
      {...props}
    />,
  );
  return { onChange, onChangeComplete };
}

test('hue slider is keyboard operable and completes on key release', () => {
  const { onChange, onChangeComplete } = renderPicker();
  const hue = screen.getByRole('slider', { name: 'Hue' });
  expect(hue).toHaveAttribute('aria-valuenow', '0');
  expect(hue).toHaveAttribute('aria-valuemax', '359');
  fireEvent.keyDown(hue, { key: 'ArrowRight', shiftKey: true });
  expect(onChange.mock.calls.at(-1)?.[0].toHsb().h).toBe(10);
  expect(onChangeComplete).not.toHaveBeenCalled();
  expect(hue).toHaveAttribute('aria-valuenow', '10');
  fireEvent.keyUp(hue, { key: 'ArrowRight' });
  expect(onChangeComplete).toHaveBeenCalledTimes(1);
  expect(onChangeComplete.mock.calls[0][0].toHsb().h).toBe(10);
  fireEvent.keyDown(hue, { key: 'End' });
  expect(hue).toHaveAttribute('aria-valuenow', '359');
});

test('saturation/brightness palette moves on two axes from the keyboard', () => {
  const { onChange } = renderPicker();
  const palette = screen.getByRole('slider', {
    name: 'Saturation / Brightness',
  });
  expect(palette).toHaveAttribute(
    'aria-valuetext',
    'Saturation 100%, Brightness 100%',
  );
  fireEvent.keyDown(palette, { key: 'ArrowLeft' });
  fireEvent.keyDown(palette, { key: 'ArrowDown' });
  const hsb = onChange.mock.calls.at(-1)?.[0].toHsb();
  expect(hsb?.s).toBeCloseTo(0.99);
  expect(hsb?.b).toBeCloseTo(0.99);
  expect(palette).toHaveAttribute(
    'aria-valuetext',
    'Saturation 99%, Brightness 99%',
  );
});

test('alpha slider edits transparency unless alpha is disabled', () => {
  const { onChange } = renderPicker();
  const alpha = screen.getByRole('slider', { name: 'Alpha' });
  expect(alpha).toHaveAttribute('aria-valuenow', '100');
  fireEvent.keyDown(alpha, { key: 'PageDown' });
  expect(onChange.mock.calls.at(-1)?.[0].toHexString()).toBe('#ff0000e6');
});

test('disabledAlpha removes the alpha slider', () => {
  renderPicker({ disabledAlpha: true });
  expect(screen.queryByRole('slider', { name: 'Alpha' })).toBeNull();
  expect(screen.getByRole('slider', { name: 'Hue' })).toBeInTheDocument();
});

test('dragging the palette emits live colors and completes once', () => {
  const { onChange, onChangeComplete } = renderPicker();
  const handle = screen.getByRole('slider', {
    name: 'Saturation / Brightness',
  });
  const palette = handle.parentElement!;
  palette.getBoundingClientRect = () => ({ ...rect }) as DOMRect;
  fireEvent.pointerDown(palette, { button: 0, clientX: 110, clientY: 20 });
  expect(handle).toHaveFocus();
  fireEvent.pointerMove(palette, { clientX: 10, clientY: 20 });
  expect(onChange.mock.calls.map(([color]) => color.toHexString())).toEqual([
    '#ff8080',
    '#ffffff',
  ]);
  fireEvent.pointerUp(palette);
  fireEvent.pointerMove(palette, { clientX: 210, clientY: 120 });
  expect(onChange).toHaveBeenCalledTimes(2);
  expect(onChangeComplete).toHaveBeenCalledTimes(1);
  expect(onChangeComplete.mock.calls[0][0].toHexString()).toBe('#ffffff');
  // The hue survives a trip through white.
  expect(screen.getByRole('slider', { name: 'Hue' })).toHaveAttribute(
    'aria-valuenow',
    '0',
  );
});

test('dragging the hue track maps pointer position to hue', () => {
  const { onChange, onChangeComplete } = renderPicker();
  const track = screen.getByRole('slider', { name: 'Hue' }).parentElement!;
  track.getBoundingClientRect = () => ({ ...rect }) as DOMRect;
  fireEvent.pointerDown(track, { button: 0, clientX: 110, clientY: 0 });
  fireEvent.pointerUp(track);
  expect(onChange.mock.calls[0][0].toHsb().h).toBeCloseTo(179.5);
  expect(onChangeComplete).toHaveBeenCalledTimes(1);
});

test('gradient stops are edited through the palette', () => {
  const { onChange } = renderPicker({
    mode: 'gradient',
    defaultValue: [
      { color: '#ff0000', percent: 0 },
      { color: '#0000ff', percent: 100 },
    ],
  });
  fireEvent.click(screen.getByRole('button', { name: 'Color stop 2' }));
  fireEvent.keyDown(screen.getByRole('slider', { name: 'Hue' }), {
    key: 'Home',
  });
  const stops = onChange.mock.calls.at(-1)?.[0].getColors();
  expect(stops?.map((stop) => stop.color.toHexString())).toEqual([
    '#ff0000',
    '#ff0000',
  ]);
});

test('a second pointer cannot update or finish the first hue drag', () => {
  const { onChange, onChangeComplete } = renderPicker();
  const track = screen.getByRole('slider', { name: 'Hue' }).parentElement!;
  track.getBoundingClientRect = () => ({ ...rect }) as DOMRect;
  fireEvent.pointerDown(track, { pointerId: 1, button: 0, clientX: 110 });
  fireEvent.pointerMove(track, { pointerId: 2, clientX: 210 });
  fireEvent.pointerUp(track, { pointerId: 2 });
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChangeComplete).not.toHaveBeenCalled();
  fireEvent.pointerUp(track, { pointerId: 1 });
  expect(onChangeComplete).toHaveBeenCalledTimes(1);
});

test('lost capture finishes a palette drag and subsequent motion is ignored', () => {
  const { onChange, onChangeComplete } = renderPicker();
  const track = screen.getByRole('slider', { name: 'Saturation / Brightness' })
    .parentElement!;
  track.getBoundingClientRect = () => ({ ...rect }) as DOMRect;
  fireEvent.pointerDown(track, {
    pointerId: 1,
    button: 0,
    clientX: 110,
    clientY: 70,
  });
  fireEvent.lostPointerCapture(track, { pointerId: 1 });
  fireEvent.pointerMove(track, { pointerId: 1, clientX: 210, clientY: 70 });
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChangeComplete).toHaveBeenCalledTimes(1);
});
