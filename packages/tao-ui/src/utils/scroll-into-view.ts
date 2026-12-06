export interface ScrollAction {
  el: Element;
  top: number;
  left: number;
}

export type ScrollMode = 'always' | 'if-needed';

export type CustomScrollBehaviorCallback<T = unknown> = (
  actions: ScrollAction[],
) => T;

export interface ScrollIntoViewBaseOptions {
  block?: ScrollLogicalPosition;
  inline?: ScrollLogicalPosition;
  scrollMode?: ScrollMode;
  boundary?: Element | ((parent: Element) => boolean) | null;
  skipOverflowHiddenElements?: boolean;
}

export interface StandardBehaviorOptions extends ScrollIntoViewBaseOptions {
  behavior?: ScrollBehavior;
}

export interface CustomBehaviorOptions<T = unknown>
  extends ScrollIntoViewBaseOptions {
  behavior: CustomScrollBehaviorCallback<T>;
}

export type Options<T = unknown> =
  | StandardBehaviorOptions
  | CustomBehaviorOptions<T>;

function isElement(node: unknown): node is Element {
  return (
    typeof node === 'object' && node !== null && (node as Node).nodeType === 1
  );
}

function canOverflow(
  overflow: string | null,
  skipOverflowHiddenElements?: boolean,
) {
  if (!overflow) return false;
  if (skipOverflowHiddenElements && overflow === 'hidden') return false;
  return overflow !== 'visible' && overflow !== 'clip';
}

function getParentElement(el: Element): Element | null {
  if (el.parentElement) return el.parentElement;
  const root = el.getRootNode();
  if (typeof ShadowRoot !== 'undefined' && root instanceof ShadowRoot) {
    return root.host;
  }
  return null;
}

function isScrollable(
  el: Element,
  skipOverflowHiddenElements?: boolean,
): boolean {
  const style = getComputedStyle(el);
  if (
    el.clientHeight < el.scrollHeight &&
    canOverflow(style.overflowY, skipOverflowHiddenElements)
  ) {
    return true;
  }
  if (
    el.clientWidth < el.scrollWidth &&
    canOverflow(style.overflowX, skipOverflowHiddenElements)
  ) {
    return true;
  }
  return false;
}

function alignAxis(options: {
  ifNeeded: boolean;
  align: ScrollLogicalPosition;
  targetStart: number;
  targetEnd: number;
  targetSize: number;
  frameStart: number;
  frameEnd: number;
  frameSize: number;
  currentScroll: number;
  maxScroll: number;
}): number {
  const {
    ifNeeded,
    align,
    targetStart,
    targetEnd,
    targetSize,
    frameStart,
    frameEnd,
    frameSize,
    currentScroll,
    maxScroll,
  } = options;

  const isInside = targetStart >= frameStart && targetEnd <= frameEnd;
  if (ifNeeded && isInside) return currentScroll;

  const startOffset = targetStart - frameStart;
  const endOffset = targetEnd - frameEnd;

  let delta = 0;
  if (align === 'start') {
    delta = startOffset;
  } else if (align === 'end') {
    delta = endOffset;
  } else if (align === 'center') {
    delta = startOffset - (frameSize - targetSize) / 2;
  } else {
    // 'nearest'
    if (targetStart < frameStart && targetEnd > frameEnd) {
      delta = 0;
    } else if (targetStart < frameStart) {
      delta = targetSize > frameSize ? targetEnd - frameEnd : startOffset;
    } else if (targetEnd > frameEnd) {
      delta = targetSize > frameSize ? startOffset : endOffset;
    }
  }

  return Math.max(0, Math.min(maxScroll, currentScroll + delta));
}

/**
 * Compute scroll offsets along scrollable ancestors up to `boundary` or the
 * document scrolling element, matching `scroll-into-view-if-needed` semantics.
 */
export function computeScrollIntoView(
  target: Element,
  options: ScrollIntoViewBaseOptions = {},
): ScrollAction[] {
  const {
    block = 'center',
    inline = 'nearest',
    scrollMode = 'always',
    boundary = null,
    skipOverflowHiddenElements = false,
  } = options;

  const doc = target.ownerDocument;
  const scrollingElement = doc.scrollingElement || doc.documentElement;
  const checkBoundary =
    typeof boundary === 'function'
      ? boundary
      : (parent: Element) => parent !== boundary;

  const frames: Element[] = [];
  let cursor: Element | null = getParentElement(target);
  while (cursor && isElement(cursor)) {
    const allowed = checkBoundary(cursor);
    if (cursor === scrollingElement) {
      if (allowed) frames.push(cursor);
      break;
    }
    if (isScrollable(cursor, skipOverflowHiddenElements)) {
      frames.push(cursor);
    }
    if (!allowed) break;
    cursor = getParentElement(cursor);
  }

  const targetRect = target.getBoundingClientRect();
  let targetTop = targetRect.top;
  let targetBottom = targetRect.bottom;
  let targetLeft = targetRect.left;
  let targetRight = targetRect.right;
  const targetWidth = targetRect.width;
  const targetHeight = targetRect.height;

  const ifNeeded = scrollMode === 'if-needed';
  const actions: ScrollAction[] = [];

  for (const frame of frames) {
    const isRoot = frame === scrollingElement;
    const frameRect = frame.getBoundingClientRect();
    const borderTop = isRoot ? 0 : frame.clientTop;
    const borderLeft = isRoot ? 0 : frame.clientLeft;
    const viewHeight = isRoot
      ? (doc.defaultView?.innerHeight ?? frame.clientHeight)
      : frame.clientHeight;
    const viewWidth = isRoot
      ? (doc.defaultView?.innerWidth ?? frame.clientWidth)
      : frame.clientWidth;
    const frameTop = (isRoot ? 0 : frameRect.top) + borderTop;
    const frameLeft = (isRoot ? 0 : frameRect.left) + borderLeft;
    const frameBottom = frameTop + viewHeight;
    const frameRight = frameLeft + viewWidth;

    const currentTop = frame.scrollTop;
    const currentLeft = frame.scrollLeft;
    const maxTop = Math.max(0, frame.scrollHeight - viewHeight);
    const maxLeft = Math.max(0, frame.scrollWidth - viewWidth);

    const nextTop = alignAxis({
      ifNeeded,
      align: block,
      targetStart: targetTop,
      targetEnd: targetBottom,
      targetSize: targetHeight,
      frameStart: frameTop,
      frameEnd: frameBottom,
      frameSize: viewHeight,
      currentScroll: currentTop,
      maxScroll: maxTop,
    });
    const nextLeft = alignAxis({
      ifNeeded,
      align: inline,
      targetStart: targetLeft,
      targetEnd: targetRight,
      targetSize: targetWidth,
      frameStart: frameLeft,
      frameEnd: frameRight,
      frameSize: viewWidth,
      currentScroll: currentLeft,
      maxScroll: maxLeft,
    });

    const deltaTop = nextTop - currentTop;
    const deltaLeft = nextLeft - currentLeft;

    if (deltaTop !== 0 || deltaLeft !== 0 || !ifNeeded) {
      actions.push({ el: frame, top: nextTop, left: nextLeft });
    }

    targetTop -= deltaTop;
    targetBottom -= deltaTop;
    targetLeft -= deltaLeft;
    targetRight -= deltaLeft;
  }

  return actions;
}

export function scrollIntoView(
  target: Element,
  options?: StandardBehaviorOptions | boolean,
): void;
export function scrollIntoView<T>(
  target: Element,
  options: CustomBehaviorOptions<T>,
): T;
export function scrollIntoView<T = unknown>(
  target: Element,
  options?: Options<T> | boolean,
): T | undefined;
export function scrollIntoView<T = unknown>(
  target: Element,
  options?: Options<T> | boolean,
): T | undefined {
  const normalized: Options<T> =
    typeof options === 'boolean'
      ? options
        ? { block: 'start', inline: 'nearest' }
        : { block: 'end', inline: 'nearest' }
      : (options ?? {});

  const actions = computeScrollIntoView(target, normalized);

  if (typeof normalized.behavior === 'function') {
    return normalized.behavior(actions);
  }

  const behavior = normalized.behavior ?? 'auto';
  for (const { el, top, left } of actions) {
    if (typeof el.scrollTo === 'function') {
      el.scrollTo({ top, left, behavior });
    } else {
      el.scrollTop = top;
      el.scrollLeft = left;
    }
  }
  return undefined;
}
