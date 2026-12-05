import { expect, test } from '@rstest/core';
import {
  reboundTransform,
  zoomTransform,
} from '../../src/components/image/image-transform';

const origin = { x: 500, y: 300 };

test('zooming without a point anchors at the image center', () => {
  expect(zoomTransform({ x: 0, y: 0, scale: 1 }, 1.5, 1, 50, origin)).toEqual({
    scale: 1.5,
    x: 0,
    y: 0,
  });
  // A panned image keeps its offset proportional to the scale.
  expect(zoomTransform({ x: 40, y: -20, scale: 1 }, 2, 1, 50, origin)).toEqual({
    scale: 2,
    x: 80,
    y: -40,
  });
});

test('zooming at a point keeps that point fixed on screen', () => {
  const point = { x: 600, y: 300 };
  const next = zoomTransform({ x: 0, y: 0, scale: 1 }, 2, 1, 50, origin, point);
  expect(next).toEqual({ scale: 2, x: -100, y: 0 });
  // The image pixel under the pointer: (point - origin - t) / scale stays put.
  expect((point.x - origin.x - next.x) / next.scale).toBe(
    (point.x - origin.x - 0) / 1,
  );
});

test('zoom clamps to min and max, touch may undershoot min', () => {
  expect(zoomTransform({ x: 0, y: 0, scale: 40 }, 2, 1, 50, origin).scale).toBe(
    50,
  );
  expect(
    zoomTransform({ x: 0, y: 0, scale: 1 }, 0.5, 1, 50, origin).scale,
  ).toBe(1);
  expect(
    zoomTransform({ x: 0, y: 0, scale: 1 }, 0.5, 1, 50, origin, origin, true)
      .scale,
  ).toBe(0.5);
});

test('rebound recenters small images and closes gaps at large image edges', () => {
  expect(reboundTransform(400, 300, 50, 50, 1000, 800)).toEqual({ x: 0, y: 0 });
  // 2000px wide image dragged right so its left edge shows a gap.
  expect(reboundTransform(2000, 300, 100, 250, 1000, 800)).toEqual({ x: 500 });
  // Dragged left until its right edge shows a gap.
  expect(reboundTransform(2000, 300, -1200, 250, 1000, 800)).toEqual({
    x: -500,
  });
  // Inside the allowed range nothing changes.
  expect(reboundTransform(2000, 1600, -500, -400, 1000, 800)).toEqual({});
});
