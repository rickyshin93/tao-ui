export type TransformType = {
  x: number;
  y: number;
  rotate: number;
  scale: number;
  flipX: boolean;
  flipY: boolean;
};
export type TransformAction =
  | 'flipY'
  | 'flipX'
  | 'rotateLeft'
  | 'rotateRight'
  | 'zoomIn'
  | 'zoomOut'
  | 'close'
  | 'prev'
  | 'next'
  | 'wheel'
  | 'doubleClick'
  | 'move'
  | 'dragRebound'
  | 'touchZoom'
  | 'reset';

export const initialTransform: TransformType = {
  x: 0,
  y: 0,
  rotate: 0,
  scale: 1,
  flipX: false,
  flipY: false,
};

type Point = { x: number; y: number };

/**
 * Scale by `ratio` (clamped to min/max) while keeping `point` fixed on screen.
 * `origin` is the untransformed image center; without a point the zoom is
 * anchored there. Touch gestures may go below `minScale` until released.
 */
export function zoomTransform(
  transform: Pick<TransformType, 'x' | 'y' | 'scale'>,
  ratio: number,
  minScale: number,
  maxScale: number,
  origin: Point,
  point: Point = origin,
  touch = false,
) {
  let scale = transform.scale * ratio;
  if (scale > maxScale) scale = maxScale;
  else if (scale < minScale && !touch) scale = minScale;
  const applied = scale / transform.scale;
  return {
    scale,
    x: (point.x - origin.x) * (1 - applied) + applied * transform.x,
    y: (point.y - origin.y) * (1 - applied) + applied * transform.y,
  };
}

function fixAxis(start: number, size: number, client: number) {
  const offset = (size - client) / 2;
  if (size > client) {
    if (start > 0) return offset;
    if (start < 0 && start + size < client) return -offset;
  } else if (start < 0 || start + size > client) {
    return start < 0 ? offset : -offset;
  }
  return undefined;
}

/**
 * Pan offset that snaps a dragged image back into view: images smaller than
 * the viewport recenter, larger ones may not expose empty space at an edge.
 */
export function reboundTransform(
  width: number,
  height: number,
  left: number,
  top: number,
  clientWidth: number,
  clientHeight: number,
): Partial<Point> {
  if (width <= clientWidth && height <= clientHeight) return { x: 0, y: 0 };
  const x = fixAxis(left, width, clientWidth);
  const y = fixAxis(top, height, clientHeight);
  return {
    ...(x === undefined ? {} : { x }),
    ...(y === undefined ? {} : { y }),
  };
}
