/** Fixed-row-height virtualization math; DOM-free so it is unit-testable. */

export interface VirtualRange {
  start: number;
  /** Exclusive end index. */
  end: number;
  offsetTop: number;
  totalHeight: number;
}

export function getVirtualRange({
  scrollTop,
  height,
  itemHeight,
  count,
  overscan = 4,
}: {
  scrollTop: number;
  height: number;
  itemHeight: number;
  count: number;
  overscan?: number;
}): VirtualRange {
  const totalHeight = count * itemHeight;
  const maxScroll = Math.max(0, totalHeight - height);
  const top = Math.min(Math.max(0, scrollTop), maxScroll);
  const first = Math.floor(top / itemHeight);
  const visible = Math.ceil(height / itemHeight) + 1;
  const start = Math.max(0, first - overscan);
  const end = Math.min(count, first + visible + overscan);
  return { start, end, offsetTop: start * itemHeight, totalHeight };
}

export type ScrollAlign = 'top' | 'bottom' | 'auto';

/** The scrollTop that reveals row `index` with the requested alignment. */
export function getScrollTopForIndex({
  index,
  align = 'auto',
  offset = 0,
  itemHeight,
  height,
  scrollTop,
  count,
}: {
  index: number;
  align?: ScrollAlign;
  offset?: number;
  itemHeight: number;
  height: number;
  scrollTop: number;
  count: number;
}): number {
  const itemTop = index * itemHeight;
  const itemBottom = itemTop + itemHeight;
  let next = scrollTop;
  if (align === 'top') next = itemTop - offset;
  else if (align === 'bottom') next = itemBottom - height + offset;
  else if (itemTop < scrollTop) next = itemTop - offset;
  else if (itemBottom > scrollTop + height) next = itemBottom - height + offset;
  const maxScroll = Math.max(0, count * itemHeight - height);
  return Math.min(Math.max(0, next), maxScroll);
}
