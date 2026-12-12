import { expect, rs, test } from '@rstest/core';
import { fireEvent, render, screen } from '@testing-library/react';
import { Slider } from '../../src/components/slider/slider';

const tooltip = { open: false };
const handles = () => screen.getAllByRole('slider');
const values = () =>
  handles().map((el) => Number(el.getAttribute('aria-valuenow')));

function railOf(container: HTMLElement) {
  const rail = container.querySelector<HTMLElement>('[data-tao-slider] > div')!;
  rail.getBoundingClientRect = () => new DOMRect(0, 0, 100, 12);
  return rail;
}

const pointer = (clientX: number, clientY = 6) => ({
  pointerId: 1,
  button: 0,
  clientX,
  clientY,
});

test('dragging the selected track preserves the distance between handles and stops at the bounds', () => {
  const complete = rs.fn();
  const { container } = render(
    <Slider
      range={{ draggableTrack: true }}
      defaultValue={[20, 60]}
      tooltip={tooltip}
      onChangeComplete={complete}
    />,
  );
  const rail = railOf(container);
  fireEvent.pointerDown(
    rail.querySelector('.tao-slider-track-slot')!,
    pointer(40),
  );
  expect(values()).toEqual([20, 60]);
  fireEvent.pointerMove(rail, pointer(55));
  expect(values()).toEqual([35, 75]);
  fireEvent.pointerMove(rail, pointer(95));
  fireEvent.pointerUp(rail, pointer(95));
  expect(complete).toHaveBeenCalledExactlyOnceWith([60, 100]);
});

test('editable range adds handles on the rail up to maxCount', () => {
  const { container } = render(
    <Slider
      range={{ editable: true, maxCount: 3 }}
      defaultValue={[10, 70]}
      tooltip={tooltip}
    />,
  );
  const rail = railOf(container);
  for (const x of [40, 90]) {
    fireEvent.pointerDown(rail, pointer(x));
    fireEvent.pointerUp(rail, pointer(x));
    expect(values()).toEqual([10, 40, 70]);
  }
});

test('dragging off an editable rail removes only the grabbed handle and respects minCount', () => {
  const { container } = render(
    <Slider
      range={{ editable: true, minCount: 2 }}
      defaultValue={[10, 40, 70]}
      tooltip={tooltip}
    />,
  );
  const rail = railOf(container);
  for (const x of [40, 70]) {
    fireEvent.pointerDown(handles()[1], pointer(x));
    fireEvent.pointerMove(rail, pointer(x, 65));
    fireEvent.pointerUp(rail, pointer(x, 65));
    expect(values()).toEqual([10, 70]);
  }
});

test('crossing a range endpoint keeps dragging the original handle', () => {
  const { container } = render(
    <Slider range defaultValue={[20, 60]} tooltip={tooltip} />,
  );
  const rail = railOf(container);
  fireEvent.pointerDown(handles()[0], pointer(20));
  fireEvent.pointerMove(rail, pointer(70));
  fireEvent.pointerMove(rail, pointer(80));
  fireEvent.pointerUp(rail, pointer(80));
  expect(values()).toEqual([60, 80]);
});

test('pressing a disabled handle cannot move its enabled neighbor', () => {
  const { container } = render(
    <Slider
      range
      disabled={[true, false]}
      defaultValue={[20, 60]}
      tooltip={tooltip}
    />,
  );
  const rail = railOf(container);
  fireEvent.pointerDown(handles()[0], pointer(20));
  fireEvent.pointerUp(rail, pointer(20));
  expect(values()).toEqual([20, 60]);
  fireEvent.keyDown(handles()[1], { key: 'Home' });
  expect(values()[0]).toBe(20);
});

test('pointer cancellation detaches the gesture without a later completion', () => {
  const complete = rs.fn();
  const { container } = render(
    <Slider defaultValue={20} onChangeComplete={complete} tooltip={tooltip} />,
  );
  const rail = railOf(container);
  fireEvent.pointerDown(rail, pointer(40));
  fireEvent.pointerCancel(rail, pointer(40));
  fireEvent.pointerMove(rail, pointer(70));
  fireEvent.pointerUp(rail, pointer(70));
  expect(values()).toEqual([40]);
  expect(complete).not.toHaveBeenCalled();
});

test('other pointers and secondary buttons cannot edit a slider', () => {
  const { container } = render(<Slider defaultValue={20} tooltip={tooltip} />);
  const rail = railOf(container);
  fireEvent.pointerDown(rail, { ...pointer(40), button: 2 });
  fireEvent.pointerUp(rail, { ...pointer(40), button: 2 });
  expect(values()).toEqual([20]);
  fireEvent.pointerDown(rail, pointer(40));
  fireEvent.pointerMove(rail, { ...pointer(70), pointerId: 2 });
  fireEvent.pointerUp(rail, pointer(40));
  expect(values()).toEqual([40]);
});

test('reacting to a disabled prop cancels the current drag', () => {
  const change = rs.fn();
  const { container, rerender } = render(
    <Slider onChange={change} tooltip={tooltip} />,
  );
  const rail = railOf(container);
  fireEvent.pointerDown(rail, pointer(40));
  rerender(<Slider disabled onChange={change} tooltip={tooltip} />);
  fireEvent.pointerMove(rail, pointer(70));
  fireEvent.pointerUp(rail, pointer(70));
  expect(change).toHaveBeenCalledExactlyOnceWith(40);
});

test('unmounting during a drag releases pointer callbacks', () => {
  const complete = rs.fn();
  const { container, unmount } = render(
    <Slider onChangeComplete={complete} tooltip={tooltip} />,
  );
  fireEvent.pointerDown(railOf(container), pointer(40));
  unmount();
  fireEvent.pointerUp(window, pointer(50));
  expect(complete).not.toHaveBeenCalled();
});

test('grabbing a handle near its edge does not jump to the pointer', () => {
  const { container } = render(<Slider defaultValue={20} tooltip={tooltip} />);
  const rail = railOf(container);
  fireEvent.pointerDown(handles()[0], pointer(23));
  fireEvent.pointerMove(rail, pointer(33));
  fireEvent.pointerUp(rail, pointer(33));
  expect(values()).toEqual([30]);
});

test('Home and End stay on marks when step is null', () => {
  render(
    <Slider
      step={null}
      marks={{ 10: 'low', 30: 'mid', 80: 'high' }}
      defaultValue={30}
      tooltip={tooltip}
    />,
  );
  fireEvent.keyDown(handles()[0], { key: 'End' });
  expect(values()).toEqual([80]);
  fireEvent.keyDown(handles()[0], { key: 'Home' });
  expect(values()).toEqual([10]);
});

test.each([
  [0.25, 0.5, 0.75],
  [0, 1e-7, 1e-7],
])('snaps from min %s with step %s', (min, step, expected) => {
  render(<Slider min={min} step={step} tooltip={tooltip} />);
  fireEvent.keyDown(handles()[0], { key: 'ArrowRight' });
  expect(values()).toEqual([expected]);
});

test('decimal dots include the last step without floating point drift', () => {
  const { container } = render(
    <Slider step={0.1} max={0.3} dots tooltip={tooltip} />,
  );
  expect(container.querySelectorAll('.tao-slider-dot')).toHaveLength(4);
});

test('bounds changes keep handles inside the rail', () => {
  const { rerender } = render(<Slider defaultValue={70} tooltip={tooltip} />);
  rerender(<Slider max={50} tooltip={tooltip} />);
  expect(values()).toEqual([50]);
});

test('autoFocus targets the first enabled handle', () => {
  render(
    <Slider
      autoFocus
      range
      disabled={[true, false]}
      defaultValue={[10, 50]}
      tooltip={tooltip}
    />,
  );
  expect(handles()[1]).toHaveFocus();
});

test('invalid steps fail before a gesture can emit NaN', () => {
  expect(() => render(<Slider step={0} />)).toThrow(RangeError);
});

test('drag feedback follows the grabbed handle across another thumb', () => {
  const { container } = render(
    <Slider range defaultValue={[20, 60]} tooltip={tooltip} />,
  );
  const rail = railOf(container);
  fireEvent.pointerDown(handles()[0], pointer(20));
  fireEvent.pointerMove(rail, pointer(85));
  expect(handles()[1]).toHaveClass('tao-slider-handle-dragging');
  fireEvent.pointerUp(rail, pointer(85));
});

test('editable inserts and deletes keep a disabled handle at its index', () => {
  const { container } = render(
    <Slider
      range={{ editable: true }}
      disabled={[false, true]}
      defaultValue={[20, 60]}
      tooltip={tooltip}
    />,
  );
  const rail = railOf(container);
  fireEvent.pointerDown(rail, pointer(40));
  fireEvent.pointerUp(rail, pointer(40));
  expect(values()).toEqual([20, 60]);
  fireEvent.keyDown(handles()[0], { key: 'Delete' });
  expect(values()).toEqual([20, 60]);
});

test('PageUp and PageDown move across discrete marks even with large gaps', () => {
  render(
    <Slider
      step={null}
      marks={{ 10: 'one', 50: 'two', 90: 'three' }}
      defaultValue={50}
      tooltip={tooltip}
    />,
  );
  fireEvent.keyDown(handles()[0], { key: 'PageUp' });
  expect(values()).toEqual([90]);
  fireEvent.keyDown(handles()[0], { key: 'PageDown' });
  expect(values()).toEqual([50]);
});

test('discrete track dragging never invents values between marks', () => {
  const { container } = render(
    <Slider
      range={{ draggableTrack: true }}
      defaultValue={[10, 30]}
      marks={{ 10: 'A', 30: 'B', 70: 'C', 90: 'D' }}
      step={null}
      tooltip={tooltip}
    />,
  );
  const rail = railOf(container);
  fireEvent.pointerDown(
    rail.querySelector('.tao-slider-track-slot')!,
    pointer(20),
  );
  fireEvent.pointerMove(rail, pointer(40));
  expect(values().every((v) => [10, 30, 70, 90].includes(v))).toBe(true);
  fireEvent.pointerMove(rail, pointer(80));
  fireEvent.pointerUp(rail, pointer(80));
  expect(values()).toEqual([70, 90]);
});

test('pushable moves neighboring handles one step and stops at a disabled handle', () => {
  render(
    <Slider
      range
      pushable
      step={5}
      disabled={[false, false, true]}
      defaultValue={[20, 25, 35]}
      tooltip={tooltip}
    />,
  );
  fireEvent.keyDown(handles()[0], { key: 'ArrowRight' });
  expect(values()).toEqual([25, 30, 35]);
  fireEvent.keyDown(handles()[0], { key: 'ArrowRight' });
  expect(values()).toEqual([25, 30, 35]);
});

test('numeric pushable maintains the requested gap in either direction', () => {
  render(
    <Slider
      range
      pushable={10}
      defaultValue={[10, 20, 30]}
      tooltip={tooltip}
    />,
  );
  fireEvent.keyDown(handles()[0], { key: 'End' });
  expect(values()).toEqual([80, 90, 100]);
  fireEvent.keyDown(handles()[2], { key: 'Home' });
  expect(values()).toEqual([0, 10, 20]);
});

test('decimal marks remain precise when dragging a discrete track', () => {
  const { container } = render(
    <Slider
      range={{ draggableTrack: true }}
      max={1}
      defaultValue={[0.1, 0.3]}
      marks={{ 0.1: 'A', 0.3: 'B', 0.7: 'C', 0.9: 'D' }}
      step={null}
      tooltip={tooltip}
    />,
  );
  const rail = railOf(container);
  fireEvent.pointerDown(
    rail.querySelector('.tao-slider-track-slot')!,
    pointer(20),
  );
  fireEvent.pointerMove(rail, pointer(80));
  fireEvent.pointerUp(rail, pointer(80));
  expect(values()).toEqual([0.7, 0.9]);
});

test('pushable advances by the next available mark when step is null', () => {
  render(
    <Slider
      range
      pushable
      step={null}
      marks={{ 10: 'A', 25: 'B', 80: 'C' }}
      defaultValue={[10, 25]}
      tooltip={tooltip}
    />,
  );
  fireEvent.keyDown(handles()[0], { key: 'ArrowRight' });
  expect(values()).toEqual([25, 80]);
});

test('pushing to End reserves the last actual mark for the next handle', () => {
  const change = rs.fn();
  render(
    <Slider
      onChange={change}
      range
      pushable
      step={null}
      marks={{ 10: 'A', 25: 'B', 80: 'C' }}
      defaultValue={[10, 25]}
      tooltip={tooltip}
    />,
  );
  fireEvent.keyDown(handles()[0], { key: 'End' });
  expect(change).toHaveBeenCalledExactlyOnceWith([25, 80]);
  expect(values()).toEqual([25, 80]);
});

test('an impossible gap never pushes handles outside the bounds', () => {
  const change = rs.fn();
  render(
    <Slider
      onChange={change}
      range
      pushable={80}
      defaultValue={[10, 50, 90]}
      tooltip={tooltip}
    />,
  );
  fireEvent.keyDown(handles()[0], { key: 'ArrowRight' });
  expect(change).not.toHaveBeenCalled();
  expect(values()).toEqual([10, 50, 90]);
});

test('explicit undefined clears a previously controlled Slider instead of restoring a stale default', () => {
  const view = render(<Slider min={5} value={30} defaultValue={20} />);
  view.rerender(<Slider min={5} value={undefined} defaultValue={20} />);
  expect(values()).toEqual([5]);
  fireEvent.keyDown(handles()[0], { key: 'ArrowRight' });
  expect(values()).toEqual([5]);
});

test('controlled keyboard proposals can be repeated when the parent declines the change', () => {
  const onChange = rs.fn();
  render(<Slider value={10} onChange={onChange} tooltip={tooltip} />);
  const handle = handles()[0];
  for (let i = 0; i < 2; i++) {
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    fireEvent.keyUp(handle, { key: 'ArrowRight' });
  }
  expect(values()).toEqual([10]);
  expect(onChange.mock.calls).toEqual([[11], [11]]);
});
