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

interface ScrollOptions {
  align?: ScrollAlign;
  offset?: number;
  itemHeight: number;
  height: number;
  scrollTop: number;
}

/** The scrollTop that reveals row `index` with the requested alignment. */
export function getScrollTopForIndex({
  index,
  count,
  ...options
}: ScrollOptions & { index: number; count: number }): number {
  return getAlignedScrollTop({
    ...options,
    itemTop: index * options.itemHeight,
    totalHeight: count * options.itemHeight,
  });
}

export function getAlignedScrollTop({
  itemTop,
  itemHeight,
  align = 'auto',
  offset = 0,
  height,
  scrollTop,
  totalHeight,
  inset = 0,
}: ScrollOptions & {
  itemTop: number;
  totalHeight: number;
  inset?: number;
}): number {
  const itemBottom = itemTop + itemHeight;
  let next = scrollTop;
  if (align === 'top' || (align === 'auto' && itemTop < scrollTop + inset))
    next = itemTop - inset - offset;
  else if (
    align === 'bottom' ||
    (align === 'auto' && itemBottom > scrollTop + height)
  )
    next = itemBottom - height + offset;
  const maxScroll = Math.max(0, totalHeight - height);
  return Math.min(Math.max(0, next), maxScroll);
}
