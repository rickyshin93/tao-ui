import {
  Children,
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useCommittedRef } from '../../utils/refs';
import {
  cx,
  type SemanticClassNames,
  type SemanticStyles,
} from '../../utils/semantic';
import './splitter.css';
import { useTaoConfig } from '../../provider/tao-provider';

// ---- Types ----

export type SplitterSemanticPart = 'root' | 'panel' | 'dragger';

export interface SplitterPanelProps {
  defaultSize?: number | string;
  size?: number | string;
  min?: number | string;
  max?: number | string;
  collapsible?: boolean | { start?: boolean; end?: boolean };
  resizable?: boolean;
  children?: ReactNode;
  style?: CSSProperties;
  className?: string;
}

export interface SplitterProps {
  orientation?: 'horizontal' | 'vertical';
  onResize?: (sizes: number[]) => void;
  onResizeEnd?: (sizes: number[]) => void;
  onResizeStart?: (sizes: number[]) => void;
  className?: string;
  classNames?: SemanticClassNames<SplitterSemanticPart>;
  styles?: SemanticStyles<SplitterSemanticPart>;
  children: ReactNode;
}

// ---- Helpers ----

function parseSize(
  value: number | string | undefined,
  total: number,
): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value === 'number') return value;
  if (value.endsWith('%')) return (parseFloat(value) / 100) * total;
  return parseFloat(value);
}

function canResizeBetween(panels: SplitterPanelProps[], index: number) {
  return (
    index < panels.length - 1 &&
    (panels[index].resizable ?? true) &&
    (panels[index + 1].resizable ?? true)
  );
}

function allocateSizes(
  panels: SplitterPanelProps[],
  previous: number[],
  available: number,
): number[] {
  const initialized = previous.length === panels.length;
  const desired = panels.map(
    (panel, i) =>
      parseSize(panel.size, available) ??
      (initialized ? previous[i] : parseSize(panel.defaultSize, available)),
  );
  const unspecified = desired.filter((size) => size === undefined).length;
  const remaining = Math.max(
    0,
    available - desired.reduce<number>((sum, size) => sum + (size ?? 0), 0),
  );
  const weights = desired.map((size) => size ?? remaining / unspecified);
  const bounds = panels.map((panel, i) => {
    const fixed = panel.size !== undefined;
    const collapsed = !fixed && panel.collapsible && weights[i] === 0;
    const min = collapsed
      ? 0
      : Math.max(0, parseSize(panel.min, available) ?? 0);
    const max = collapsed
      ? 0
      : Math.max(min, parseSize(panel.max, available) ?? Infinity);
    return { fixed, min, max };
  });
  const fixedTotal = weights.reduce(
    (sum, size, i) => sum + (bounds[i].fixed ? size : 0),
    0,
  );
  const flexibleTotal = weights.reduce(
    (sum, size, i) => sum + (bounds[i].fixed ? 0 : size),
    0,
  );
  const flexibleCount = bounds.filter((bound) => !bound.fixed).length;
  const flexibleSpace = Math.max(0, available - fixedTotal);
  const next = weights.map((size, i) => {
    if (bounds[i].fixed) return size;
    const share = flexibleTotal > 0 ? size / flexibleTotal : 1 / flexibleCount;
    return Math.max(
      bounds[i].min,
      Math.min(bounds[i].max, flexibleSpace * share),
    );
  });

  // Each incomplete pass exhausts at least one panel's capacity.
  for (let pass = 0; pass < panels.length; pass++) {
    const delta = available - next.reduce((sum, size) => sum + size, 0);
    if (Math.abs(delta) < 0.001) break;
    const adjustable = bounds
      .map((_, i) => i)
      .filter(
        (i) =>
          !bounds[i].fixed &&
          (delta > 0 ? next[i] < bounds[i].max : next[i] > bounds[i].min),
      );
    if (adjustable.length === 0) break;
    const totalWeight = adjustable.reduce((sum, i) => sum + weights[i], 0);
    for (const i of adjustable) {
      const share =
        totalWeight > 0 ? weights[i] / totalWeight : 1 / adjustable.length;
      next[i] = Math.max(
        bounds[i].min,
        Math.min(bounds[i].max, next[i] + delta * share),
      );
    }
  }
  return next;
}

// ---- Icons ----

function CollapseIcon({
  direction,
}: {
  direction: 'start' | 'end';
  orientation: 'horizontal' | 'vertical';
}) {
  // Simple chevron — rotated via CSS
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
      focusable="false"
      data-tao-collapse-direction={direction}
    >
      <path
        d="M7.5 2.5L4 6l3.5 3.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// ---- Splitter.Panel ----

export function Panel(_props: SplitterPanelProps): ReactNode {
  // Rendered by Splitter parent, not standalone
  return null;
}

// ---- Splitter ----

export function Splitter({
  orientation = 'horizontal',
  onResize,
  onResizeEnd,
  onResizeStart,
  className,
  classNames,
  styles,
  children,
}: SplitterProps) {
  const { locale } = useTaoConfig();
  const containerRef = useRef<HTMLDivElement>(null);

  const { panels, panelKeys } = useMemo(() => {
    const nextPanels: SplitterPanelProps[] = [];
    const keys: string[] = [];
    const childArray = Children.toArray(children);

    for (const child of childArray) {
      if (child && typeof child === 'object' && 'type' in child) {
        const panelChild = child as {
          type?: unknown;
          props?: SplitterPanelProps;
        };

        if (panelChild.type === Panel && panelChild.props) {
          nextPanels.push(panelChild.props);
          keys.push(String(child.key));
        }
      }
    }

    return { panels: nextPanels, panelKeys: keys };
  }, [children]);

  const panelCount = panels.length;
  const isHorizontal = orientation === 'horizontal';

  // ---- Size state ----
  const [sizes, setSizes] = useState<number[]>([]);
  const [containerSize, setContainerSize] = useState(0);

  const [order, setOrder] = useState(panelKeys);
  if (
    order.length !== panelCount ||
    order.some((key, i) => key !== panelKeys[i])
  ) {
    setOrder(panelKeys);
    // Reconcile before commit so changing the panel count never unmounts surviving editors.
    if (sizes.length && panelCount) {
      const previous = new Map(order.map((key, i) => [key, sizes[i]]));
      const available =
        containerSize > 0
          ? Math.max(0, containerSize - (panelCount - 1))
          : sizes.reduce((sum, size) => sum + size, 0);
      const weights = panelKeys.map(
        (key, i) =>
          previous.get(key) ??
          parseSize(panels[i].defaultSize, available) ??
          available / panelCount,
      );
      setSizes(allocateSizes(panels, weights, available));
    } else if (!panelCount) setSizes([]);
  }

  // Observe container size
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const total = isHorizontal
        ? entry.contentRect.width
        : entry.contentRect.height;
      setContainerSize(total);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [isHorizontal]);

  useEffect(() => {
    if (containerSize <= 0 || panelCount === 0) return;
    const available = Math.max(0, containerSize - (panelCount - 1));
    const next = allocateSizes(panels, sizes, available);
    if (
      next.length !== sizes.length ||
      next.some((size, i) => Math.abs(size - sizes[i]) > 0.001)
    ) {
      setSizes(next);
    }
  }, [containerSize, panelCount, panels, sizes]);

  // ---- Drag logic ----
  const activeDrag = useRef<{ index: number; cleanup: () => void } | null>(
    null,
  );
  useEffect(() => {
    // A drag belongs to the original pair of panels on the original axis.
    void orientation;
    void order;
    return () => activeDrag.current?.cleanup();
  }, [orientation, order]);
  useEffect(() => {
    const drag = activeDrag.current;
    if (drag && !canResizeBetween(panels, drag.index)) drag.cleanup();
  }, [panels]);

  const resizePanels = useCallback(
    (index: number, delta: number, startSizes: number[]) => {
      const draggerSpace = (panelCount - 1) * 1;
      const available = containerSize - draggerSpace;
      const leftIdx = index;
      const rightIdx = index + 1;
      const leftMin = parseSize(panels[leftIdx].min, available) ?? 0;
      const leftMax = parseSize(panels[leftIdx].max, available);
      const rightMin = parseSize(panels[rightIdx].min, available) ?? 0;
      const rightMax = parseSize(panels[rightIdx].max, available);
      const total = startSizes[leftIdx] + startSizes[rightIdx];
      let newLeft = startSizes[leftIdx] + delta;

      newLeft = Math.max(newLeft, leftMin);
      if (leftMax !== undefined) newLeft = Math.min(newLeft, leftMax);
      if (rightMin !== undefined) newLeft = Math.min(newLeft, total - rightMin);
      if (rightMax !== undefined) newLeft = Math.max(newLeft, total - rightMax);
      newLeft = Math.max(0, Math.min(newLeft, total));

      const next = [...startSizes];
      next[leftIdx] = newLeft;
      next[rightIdx] = total - newLeft;
      return next;
    },
    [containerSize, panelCount, panels],
  );
  const dragSettings = useCommittedRef({ resizePanels, onResize, onResizeEnd });

  const handleDragStart = useCallback(
    (index: number, e: React.PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      activeDrag.current?.cleanup();
      const pos = isHorizontal ? e.clientX : e.clientY;
      const ownerDocument = e.currentTarget.ownerDocument;
      const pointerId = e.pointerId;
      const sign =
        isHorizontal &&
        getComputedStyle(containerRef.current!).direction === 'rtl'
          ? -1
          : 1;
      const startSizes = [...sizes];
      let currentSizes = startSizes;

      const handleMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        const delta = ((isHorizontal ? ev.clientX : ev.clientY) - pos) * sign;

        const next = dragSettings.current.resizePanels(
          index,
          delta,
          startSizes,
        );
        currentSizes = next;

        setSizes(next);
        dragSettings.current.onResize?.([...next]);
      };

      const cleanup = () => {
        ownerDocument.removeEventListener('pointermove', handleMove);
        ownerDocument.removeEventListener('pointerup', handleEnd);
        ownerDocument.removeEventListener('pointercancel', handleEnd);
        activeDrag.current = null;
      };
      const handleEnd = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        cleanup();
        dragSettings.current.onResizeEnd?.([...currentSizes]);
      };
      activeDrag.current = { index, cleanup };

      ownerDocument.addEventListener('pointermove', handleMove);
      ownerDocument.addEventListener('pointerup', handleEnd);
      ownerDocument.addEventListener('pointercancel', handleEnd);
      onResizeStart?.([...sizes]);
    },
    [dragSettings, isHorizontal, onResizeStart, sizes],
  );

  const handleDraggerKeyDown = useCallback(
    (index: number, event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.defaultPrevented || event.target !== event.currentTarget)
        return;
      const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
      const growKey = isHorizontal
        ? rtl
          ? 'ArrowLeft'
          : 'ArrowRight'
        : 'ArrowDown';
      const shrinkKey = isHorizontal
        ? rtl
          ? 'ArrowRight'
          : 'ArrowLeft'
        : 'ArrowUp';
      if (event.key !== growKey && event.key !== shrinkKey) return;
      event.preventDefault();
      const delta = event.key === growKey ? 10 : -10;
      const next = resizePanels(index, delta, sizes);
      if (next[index] === sizes[index] && next[index + 1] === sizes[index + 1])
        return;
      onResizeStart?.([...sizes]);
      setSizes(next);
      onResize?.([...next]);
      onResizeEnd?.([...next]);
    },
    [isHorizontal, onResize, onResizeEnd, onResizeStart, resizePanels, sizes],
  );

  // ---- Collapse ----
  const getCollapseSizes = useCallback(
    (index: number, direction: 'start' | 'end') => {
      const draggerSpace = (panelCount - 1) * 1;
      const available = containerSize - draggerSpace;

      const targetIdx = direction === 'start' ? index : index + 1;
      const adjacentIdx = direction === 'start' ? index + 1 : index;

      const next = [...sizes];
      const isCollapsed = next[targetIdx] <= 0;
      const target = panels[targetIdx];
      const adjacent = panels[adjacentIdx];
      const adjacentMax = parseSize(adjacent.max, available);

      if (isCollapsed) {
        const adjacentMin = parseSize(adjacent.min, available) ?? 0;
        const targetMin = parseSize(target.min, available) ?? 0;
        const targetMax = parseSize(target.max, available) ?? Infinity;
        const minTake = Math.max(
          targetMin,
          next[adjacentIdx] - (adjacentMax ?? Infinity),
        );
        const maxTake = Math.min(targetMax, next[adjacentIdx] - adjacentMin);
        if (maxTake < minTake || maxTake <= 0) return;
        const def = parseSize(target.defaultSize, available);
        const expandTo = def && def > 0 ? def : available / panelCount;
        const take = Math.max(minTake, Math.min(expandTo, maxTake));
        next[targetIdx] = take;
        next[adjacentIdx] -= take;
      } else {
        if (
          adjacentMax !== undefined &&
          next[adjacentIdx] + next[targetIdx] > adjacentMax
        ) {
          return;
        }
        next[adjacentIdx] += next[targetIdx];
        next[targetIdx] = 0;
      }
      return next;
    },
    [panelCount, containerSize, panels, sizes],
  );

  const handleCollapse = (next: number[]) => {
    setSizes(next);
    onResize?.([...next]);
    onResizeEnd?.([...next]);
  };

  // ---- Collapsible config for each dragger ----
  function getDraggerCollapse(index: number): { start: boolean; end: boolean } {
    const leftPanel = panels[index];
    const rightPanel = panels[index + 1];

    let startCollapsible = false;
    let endCollapsible = false;

    if (leftPanel.collapsible === true) startCollapsible = true;
    else if (typeof leftPanel.collapsible === 'object') {
      if (leftPanel.collapsible.end) startCollapsible = true;
    }

    if (rightPanel.collapsible === true) endCollapsible = true;
    else if (typeof rightPanel.collapsible === 'object') {
      if (rightPanel.collapsible.start) endCollapsible = true;
    }

    return { start: startCollapsible, end: endCollapsible };
  }

  // ---- Render ----
  if (sizes.length !== panelCount) {
    return (
      <div
        ref={containerRef}
        data-tao-splitter=""
        data-tao-orientation={orientation}
        className={cx(classNames?.root, className)}
        style={styles?.root}
      />
    );
  }

  return (
    <div
      ref={containerRef}
      data-tao-splitter=""
      data-tao-orientation={orientation}
      className={cx(classNames?.root, className)}
      style={styles?.root}
    >
      {panels.map((panel, i) => {
        const sizeStyle = isHorizontal
          ? { width: sizes[i], flexShrink: 0, flexGrow: 0 }
          : { height: sizes[i], flexShrink: 0, flexGrow: 0 };
        const isCollapsed = sizes[i] <= 0;
        const draggerResizable = canResizeBetween(panels, i);
        const available = containerSize - (panelCount - 1);
        const pairSize = sizes[i] + (sizes[i + 1] ?? 0);
        const nextMin = parseSize(panels[i + 1]?.min, available) ?? 0;
        const nextMax = parseSize(panels[i + 1]?.max, available) ?? pairSize;
        const valueMin = Math.max(
          parseSize(panel.min, available) ?? 0,
          pairSize - nextMax,
        );
        const valueMax = Math.min(
          parseSize(panel.max, available) ?? pairSize,
          pairSize - nextMin,
        );

        return (
          <div key={panelKeys[i]} style={{ display: 'contents' }}>
            <div
              data-tao-splitter-panel=""
              data-tao-collapsed={isCollapsed || undefined}
              className={cx(classNames?.panel, panel.className)}
              style={{ ...sizeStyle, ...styles?.panel, ...panel.style }}
            >
              {panel.children}
            </div>
            {i < panelCount - 1 && (
              // biome-ignore lint/a11y/useSemanticElements: an interactive splitter separator needs a focusable div with drag handlers.
              <div
                data-tao-splitter-dragger=""
                data-tao-orientation={orientation}
                role="separator"
                aria-label={locale.messages.resizePanels(i + 1, i + 2)}
                aria-orientation={isHorizontal ? 'vertical' : 'horizontal'}
                aria-valuemin={Math.round(Math.min(valueMin, sizes[i]))}
                aria-valuemax={Math.round(Math.max(valueMax, sizes[i]))}
                aria-valuenow={Math.round(sizes[i])}
                tabIndex={draggerResizable ? 0 : undefined}
                className={cx(classNames?.dragger)}
                style={styles?.dragger}
                onPointerDown={(e) => {
                  if (draggerResizable) {
                    handleDragStart(i, e);
                  }
                }}
                onKeyDown={(event) => {
                  if (draggerResizable) handleDraggerKeyDown(i, event);
                }}
              >
                <div data-tao-splitter-dragger-bar="" />
                {(() => {
                  const { start, end } = getDraggerCollapse(i);
                  const startSizes = start
                    ? getCollapseSizes(i, 'start')
                    : undefined;
                  const endSizes = end ? getCollapseSizes(i, 'end') : undefined;
                  return (
                    <>
                      {start && (
                        <button
                          type="button"
                          data-tao-splitter-collapse=""
                          data-tao-collapse-direction="start"
                          data-tao-orientation={orientation}
                          aria-label={locale.messages.collapsePanel}
                          disabled={!startSizes}
                          onPointerDown={(event) => event.stopPropagation()}
                          onClick={() =>
                            startSizes && handleCollapse(startSizes)
                          }
                        >
                          <CollapseIcon
                            direction={sizes[i] <= 0 ? 'end' : 'start'}
                            orientation={orientation}
                          />
                        </button>
                      )}
                      {end && (
                        <button
                          type="button"
                          data-tao-splitter-collapse=""
                          data-tao-collapse-direction="end"
                          data-tao-orientation={orientation}
                          aria-label={locale.messages.collapsePanel}
                          disabled={!endSizes}
                          onPointerDown={(event) => event.stopPropagation()}
                          onClick={() => endSizes && handleCollapse(endSizes)}
                        >
                          <CollapseIcon
                            direction={sizes[i + 1] <= 0 ? 'start' : 'end'}
                            orientation={orientation}
                          />
                        </button>
                      )}
                    </>
                  );
                })()}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

Splitter.Panel = Panel;
