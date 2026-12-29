import { afterEach, expect, rstest, test } from '@rstest/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import {
  Carousel,
  type CarouselRef,
} from '../../src/components/carousel/carousel';

const slides = ['A', 'B', 'C'];
afterEach(() => {
  rstest.useRealTimers();
});

test('looping does not mount duplicate controls or submit the edge slides twice', () => {
  const { container } = render(
    <form>
      <Carousel>
        <input id="first" name="step" defaultValue="one" />
        <input name="step" defaultValue="two" />
      </Carousel>
    </form>,
  );
  expect(container.querySelectorAll('#first')).toHaveLength(1);
  expect(new FormData(container.querySelector('form')!).getAll('step')).toEqual(
    ['one', 'two'],
  );
});

test('touch works by default while mouse dragging and disabled touch gestures do not move the slide', () => {
  const afterChange = rstest.fn();
  const { container, rerender } = render(
    <Carousel afterChange={afterChange}>{slides}</Carousel>,
  );
  const list = container.querySelector('.slick-list')!;
  const swipe = (pointerType: string) => {
    fireEvent.pointerDown(list, { pointerId: 1, pointerType, clientX: 100 });
    fireEvent.pointerUp(list, { pointerId: 1, pointerType, clientX: 40 });
  };
  swipe('mouse');
  expect(afterChange).not.toHaveBeenCalled();
  swipe('touch');
  expect(afterChange).toHaveBeenLastCalledWith(1);
  rerender(
    <Carousel draggable swipe={false} afterChange={afterChange}>
      {slides}
    </Carousel>,
  );
  swipe('touch');
  rerender(
    <Carousel draggable touchMove={false} afterChange={afterChange}>
      {slides}
    </Carousel>,
  );
  swipe('touch');
  expect(afterChange).toHaveBeenCalledTimes(1);
  swipe('mouse');
  expect(afterChange).toHaveBeenLastCalledWith(2);
});

test('a cancelled drag, another pointer and a vertical scroll cannot complete a horizontal drag', () => {
  const afterChange = rstest.fn();
  const { container } = render(
    <Carousel draggable afterChange={afterChange}>
      {slides}
    </Carousel>,
  );
  const list = container.querySelector('.slick-list')!;
  const start = () =>
    fireEvent.pointerDown(list, {
      pointerId: 1,
      pointerType: 'mouse',
      clientX: 100,
    });
  start();
  fireEvent.pointerUp(list, { pointerId: 2, clientX: 0 });
  fireEvent.pointerCancel(list, { pointerId: 1 });
  fireEvent.pointerUp(list, { pointerId: 1, clientX: 0 });
  start();
  fireEvent.pointerUp(list, { pointerId: 1, clientX: 50, clientY: 100 });
  expect(afterChange).not.toHaveBeenCalled();
});

test.each([
  { rtl: false, vertical: false, next: 'ArrowRight', prev: 'ArrowLeft' },
  { rtl: true, vertical: false, next: 'ArrowLeft', prev: 'ArrowRight' },
  { rtl: true, vertical: true, next: 'ArrowDown', prev: 'ArrowUp' },
])(
  'accessibility supports keyboard navigation in the slide direction ($next)',
  ({ rtl, vertical, next, prev }) => {
    const afterChange = rstest.fn();
    const { container } = render(
      <Carousel
        rtl={rtl}
        vertical={vertical}
        accessibility
        slidesToScroll={2}
        afterChange={afterChange}
      >
        <input aria-label="Name" />
        <span>B</span>
        <span>C</span>
      </Carousel>,
    );
    const list = container.querySelector<HTMLElement>('.slick-list')!;
    expect(list.tabIndex).toBe(0);
    fireEvent.keyDown(screen.getByRole('textbox'), { key: next });
    fireEvent.keyDown(list, { key: next, ctrlKey: true });
    expect(afterChange).not.toHaveBeenCalled();
    expect(fireEvent.keyDown(list, { key: next })).toBe(false);
    fireEvent.keyDown(list, { key: prev });
    expect(afterChange.mock.calls).toEqual([[2], [0]]);
  },
);

test('accessibility=false leaves the viewport out of the tab order and ignores arrow keys', () => {
  const afterChange = rstest.fn();
  const { container } = render(
    <Carousel accessibility={false} afterChange={afterChange}>
      {slides}
    </Carousel>,
  );
  const list = container.querySelector<HTMLElement>('.slick-list')!;
  expect(list.tabIndex).toBe(-1);
  fireEvent.keyDown(list, { key: 'ArrowRight' });
  expect(afterChange).not.toHaveBeenCalled();
});

test('focusOnSelect moves to a visible slide unless its click is cancelled', () => {
  const afterChange = rstest.fn();
  render(
    <Carousel focusOnSelect slidesToShow={2} afterChange={afterChange}>
      <span>A</span>
      <div>
        <button type="button" onClick={(event) => event.preventDefault()}>
          Stay
        </button>
        <span>B</span>
      </div>
      <span>C</span>
    </Carousel>,
  );
  fireEvent.click(screen.getByText('Stay'));
  expect(afterChange).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('B'));
  expect(afterChange).toHaveBeenCalledExactlyOnceWith(1);
});

test('waitForAnimate holds rapid navigation only while a transition is running', () => {
  rstest.useFakeTimers();
  const ref = createRef<CarouselRef>();
  const afterChange = rstest.fn();
  render(
    <Carousel waitForAnimate ref={ref} speed={300} afterChange={afterChange}>
      {slides}
    </Carousel>,
  );
  act(() => ref.current!.next());
  act(() => rstest.advanceTimersByTime(299));
  act(() => ref.current!.next());
  expect(afterChange.mock.calls).toEqual([[1]]);
  act(() => rstest.advanceTimersByTime(1));
  act(() => ref.current!.next());
  expect(afterChange.mock.calls).toEqual([[1], [2]]);
  act(() => rstest.advanceTimersByTime(300));
  act(() => ref.current!.goTo(0, true));
  act(() => ref.current!.next());
  expect(afterChange.mock.calls).toEqual([[1], [2], [0], [1]]);
});

test('focus and dot hover pause autoplay independently until both leave', () => {
  rstest.useFakeTimers();
  const afterChange = rstest.fn();
  const { container } = render(
    <Carousel
      autoplay
      autoplaySpeed={100}
      pauseOnHover={false}
      pauseOnFocus
      pauseOnDotsHover
      afterChange={afterChange}
    >
      {slides}
    </Carousel>,
  );
  const dots = container.querySelector('.slick-dots')!;
  const button = dots.querySelector('button')!;
  fireEvent.focus(button);
  act(() => rstest.advanceTimersByTime(100));
  expect(afterChange).not.toHaveBeenCalled();
  fireEvent.mouseEnter(dots);
  fireEvent.blur(button);
  act(() => rstest.advanceTimersByTime(100));
  expect(afterChange).not.toHaveBeenCalled();
  fireEvent.mouseLeave(dots);
  act(() => rstest.advanceTimersByTime(100));
  expect(afterChange).toHaveBeenCalledWith(1);
});

test('disabling pauseOnHover while hovered resumes autoplay', () => {
  rstest.useFakeTimers();
  const afterChange = rstest.fn();
  const carousel = (pause: boolean) => (
    <Carousel
      autoplay
      autoplaySpeed={100}
      pauseOnHover={pause}
      afterChange={afterChange}
    >
      {slides}
    </Carousel>
  );
  const { container, rerender } = render(carousel(true));
  fireEvent.mouseEnter(container.firstElementChild!);
  act(() => rstest.advanceTimersByTime(100));
  expect(afterChange).not.toHaveBeenCalled();
  rerender(carousel(false));
  act(() => rstest.advanceTimersByTime(100));
  expect(afterChange).toHaveBeenCalledWith(1);
});

test('custom arrows and dots keep their handlers, can veto navigation and default to non-submit buttons', () => {
  const afterChange = rstest.fn();
  const onClick = rstest.fn((event: { preventDefault(): void }) =>
    event.preventDefault(),
  );
  const { container } = render(
    <form>
      <Carousel
        arrows
        infinite={false}
        prevArrow={<button type="button">Back</button>}
        nextArrow={
          <button type={undefined} onClick={onClick}>
            Forward
          </button>
        }
        customPaging={(index) => (
          <button type={undefined} onClick={onClick}>
            Page {index}
          </button>
        )}
        afterChange={afterChange}
      >
        {slides}
      </Carousel>
    </form>,
  );
  expect(screen.getByText('Back')).toBeDisabled();
  for (const button of container.querySelectorAll('button'))
    expect(button.type).toBe('button');
  fireEvent.click(screen.getByText('Forward'));
  fireEvent.click(screen.getByText('Page 2'));
  expect(onClick).toHaveBeenCalledTimes(2);
  expect(afterChange).not.toHaveBeenCalled();
});

test.each(['scrollx', 'fade'] as const)(
  'goTo can skip one %s transition and resume with the requested easing',
  (effect) => {
    const ref = createRef<CarouselRef>();
    const { container } = render(
      <Carousel ref={ref} effect={effect} speed={400} easing="linear">
        {slides}
      </Carousel>,
    );
    const transition = () =>
      container.querySelector<HTMLElement>(
        effect === 'fade' ? '.slick-current' : '.slick-track',
      )!.style.transition;
    act(() => ref.current!.goTo(2, true));
    expect(transition()).toBe('');
    act(() => ref.current!.prev());
    expect(transition()).toContain('400ms linear');
  },
);
