import { type RefObject, useCallback, useLayoutEffect, useState } from 'react';
import type { AutoSizeOptions } from './textarea';

export function useTextareaAutoSize(
  innerRef: RefObject<HTMLTextAreaElement | null>,
  autoSize: boolean | AutoSizeOptions | undefined,
  value: string,
) {
  const [measuredStyle, setMeasuredStyle] = useState<{
    height: number;
    overflowY: 'auto' | 'hidden';
  }>();

  const resize = useCallback(() => {
    const el = innerRef.current;
    if (!el || !autoSize) return;
    const previousHeight = el.style.height;
    el.style.height = '0px';
    const cs = getComputedStyle(el);
    const lineHeight = Number.parseFloat(cs.lineHeight) || 0;
    const padding =
      (Number.parseFloat(cs.paddingTop) || 0) +
      (Number.parseFloat(cs.paddingBottom) || 0);
    const border =
      (Number.parseFloat(cs.borderTopWidth) || 0) +
      (Number.parseFloat(cs.borderBottomWidth) || 0);
    // scrollHeight includes padding and excludes borders.
    const offset = cs.boxSizing === 'content-box' ? -padding : border;
    const rowOffset = padding + offset;
    const opts = typeof autoSize === 'object' ? autoSize : {};
    let height = Math.max(0, el.scrollHeight + offset);
    if (opts.minRows) {
      height = Math.max(height, opts.minRows * lineHeight + rowOffset);
    }
    let overflowY: 'auto' | 'hidden' = 'hidden';
    if (opts.maxRows) {
      const max = opts.maxRows * lineHeight + rowOffset;
      if (height > max) {
        height = max;
        overflowY = 'auto';
      }
    }
    el.style.height = previousHeight;
    setMeasuredStyle((previous) =>
      previous?.height === height && previous.overflowY === overflowY
        ? previous
        : { height, overflowY },
    );
  }, [autoSize, innerRef]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: re-measure on value change
  useLayoutEffect(() => {
    resize();
  }, [resize, value]);

  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el || !autoSize) return;
    let width: number | undefined;
    let frame = 0;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === width) return;
      width = entry.contentRect.width;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(resize);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [autoSize, innerRef, resize]);

  return autoSize ? measuredStyle : undefined;
}
