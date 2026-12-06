import { expect, rstest, test } from '@rstest/core';
import {
  computeScrollIntoView,
  scrollIntoView,
} from '../../src/utils/scroll-into-view';

function setupContainer(options: {
  containerRect: DOMRect;
  targetRect: DOMRect;
  scrollTop?: number;
  scrollLeft?: number;
  scrollHeight?: number;
  scrollWidth?: number;
  overflowY?: string;
}) {
  const container = document.createElement('div');
  const target = document.createElement('div');
  container.style.overflowY = options.overflowY ?? 'auto';
  container.appendChild(target);
  document.body.appendChild(container);

  Object.defineProperty(container, 'clientHeight', {
    value: options.containerRect.height,
    configurable: true,
  });
  Object.defineProperty(container, 'clientWidth', {
    value: options.containerRect.width,
    configurable: true,
  });
  Object.defineProperty(container, 'scrollHeight', {
    value: options.scrollHeight ?? 1000,
    configurable: true,
  });
  Object.defineProperty(container, 'scrollWidth', {
    value: options.scrollWidth ?? options.containerRect.width,
    configurable: true,
  });
  container.scrollTop = options.scrollTop ?? 0;
  container.scrollLeft = options.scrollLeft ?? 0;
  container.getBoundingClientRect = () => options.containerRect;
  target.getBoundingClientRect = () => options.targetRect;

  return {
    container,
    target,
    cleanup: () => container.remove(),
  };
}

test('scrollMode="if-needed" skips already-visible targets and scrolls out-of-view targets', () => {
  const visible = setupContainer({
    containerRect: new DOMRect(0, 0, 300, 200),
    targetRect: new DOMRect(0, 50, 200, 40),
  });
  expect(
    computeScrollIntoView(visible.target, {
      scrollMode: 'if-needed',
      block: 'nearest',
      boundary: visible.container.parentElement,
    }),
  ).toEqual([]);
  visible.cleanup();

  const below = setupContainer({
    containerRect: new DOMRect(0, 0, 300, 200),
    targetRect: new DOMRect(0, 260, 200, 40),
  });
  expect(
    computeScrollIntoView(below.target, {
      scrollMode: 'if-needed',
      block: 'nearest',
      boundary: below.container.parentElement,
    }),
  ).toEqual([{ el: below.container, top: 100, left: 0 }]);
  below.cleanup();
});

test('block="center" and boundary stop before document scrolling element', () => {
  const { container, target, cleanup } = setupContainer({
    containerRect: new DOMRect(0, 0, 300, 200),
    targetRect: new DOMRect(0, 300, 200, 40),
    scrollTop: 20,
  });

  const actions = computeScrollIntoView(target, {
    block: 'center',
    boundary: container,
  });
  expect(actions).toEqual([{ el: container, top: 240, left: 0 }]);

  const behavior = rstest.fn();
  scrollIntoView(target, { block: 'center', boundary: container, behavior });
  expect(behavior).toHaveBeenCalledWith([{ el: container, top: 240, left: 0 }]);
  cleanup();
});

test('skipOverflowHiddenElements ignores overflow: hidden containers', () => {
  const { container, target, cleanup } = setupContainer({
    containerRect: new DOMRect(0, 0, 300, 200),
    targetRect: new DOMRect(0, 300, 200, 40),
    overflowY: 'hidden',
  });

  expect(
    computeScrollIntoView(target, {
      skipOverflowHiddenElements: true,
      boundary: container,
    }),
  ).toEqual([]);
  cleanup();
});

test('standard behavior applies scrollTo or falls back to scrollTop/scrollLeft', () => {
  const { container, target, cleanup } = setupContainer({
    containerRect: new DOMRect(0, 0, 300, 200),
    targetRect: new DOMRect(0, 260, 200, 40),
  });

  const scrollTo = rstest.fn();
  container.scrollTo = scrollTo;
  scrollIntoView(target, {
    scrollMode: 'if-needed',
    block: 'nearest',
    behavior: 'smooth',
    boundary: container,
  });
  expect(scrollTo).toHaveBeenCalledWith({
    top: 100,
    left: 0,
    behavior: 'smooth',
  });
  cleanup();
});
