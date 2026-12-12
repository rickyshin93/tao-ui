import { getAlignedScrollTop, type ScrollAlign } from './virtual-list';

/** Scroll the list itself, leaving the page and surrounding dialogs in place. */
export function scrollToRow(
  list: HTMLElement,
  row: Element,
  align?: ScrollAlign,
  offset?: number,
) {
  const rect = row.getBoundingClientRect();
  const { scrollTop, clientTop, clientHeight, scrollHeight } = list;
  list.scrollTop = getAlignedScrollTop({
    itemTop:
      rect.top - list.getBoundingClientRect().top - clientTop + scrollTop,
    itemHeight: rect.height,
    height: clientHeight,
    totalHeight: scrollHeight,
    scrollTop,
    align,
    offset,
  });
}
