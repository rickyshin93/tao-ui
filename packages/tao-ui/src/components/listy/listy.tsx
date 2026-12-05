import {
  type CSSProperties,
  forwardRef,
  type Key,
  type ReactElement,
  type ReactNode,
  type Ref,
  type UIEventHandler,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTaoDirection } from '../../provider/tao-context';
import { cx } from '../../utils/semantic';
import './listy.css';

export type ScrollAlign = 'top' | 'bottom' | 'auto';
export interface ListyClassNames {
  root?: string;
  item?: string;
  groupHeader?: string;
}
export interface ListyStyles {
  root?: CSSProperties;
  item?: CSSProperties;
  groupHeader?: CSSProperties;
}
export type ListyScrollToConfig =
  | number
  | { top?: number; left?: number }
  | { key: Key; align?: ScrollAlign; offset?: number }
  | { groupKey: Key; align?: ScrollAlign; offset?: number };

export interface ListyRef {
  scrollTo: (config: ListyScrollToConfig) => void;
}

export interface ListyGroupConfig<T, K extends Key = Key> {
  key: (item: T) => K;
  title?: (key: K, items: T[]) => ReactNode;
}

export type ListySemanticPart = 'root' | 'item' | 'groupHeader';

export interface ListyProps<T = Record<string, unknown>, K extends Key = Key> {
  prefixCls?: string;
  rootClassName?: string;
  className?: string;
  style?: CSSProperties;
  items?: T[];
  rowKey?: keyof T | ((item: T, index: number) => Key);
  itemRender: (item: T, index: number) => ReactNode;
  group?: ListyGroupConfig<T, K>;
  height?: number;
  scrollWidth?: number;
  virtual?: boolean;
  sticky?: boolean;
  rowHoverable?: boolean;
  direction?: 'ltr' | 'rtl';
  onScroll?: UIEventHandler<HTMLDivElement>;
  classNames?:
    | ListyClassNames
    | ((info: { props: ListyProps<T, K> }) => ListyClassNames);
  styles?: ListyStyles | ((info: { props: ListyProps<T, K> }) => ListyStyles);
}

const ITEM_HEIGHT = 46;
const OVERSCAN = 4;

type FlatEntry<T, K extends Key> =
  | {
      kind: 'group';
      groupKey: K;
      title: ReactNode;
    }
  | {
      kind: 'item';
      item: T;
      index: number;
      key: Key;
    };

function resolveRowKey<T>(
  item: T,
  index: number,
  rowKey: ListyProps<T>['rowKey'],
): Key {
  if (typeof rowKey === 'function') return rowKey(item, index);
  if (rowKey !== undefined && item && typeof item === 'object') {
    return (item as Record<PropertyKey, Key>)[rowKey] ?? index;
  }
  return index;
}

function alignToBlock(align?: ScrollAlign): ScrollLogicalPosition {
  if (align === 'top') return 'start';
  if (align === 'bottom') return 'end';
  return 'nearest';
}

function ListyRoot<T, K extends Key = Key>(
  props: ListyProps<T, K>,
  ref: Ref<ListyRef>,
) {
  const {
    prefixCls = 'tao-listy',
    className,
    rootClassName,
    style,
    classNames,
    styles,
    items = [],
    rowKey,
    itemRender,
    group,
    height,
    scrollWidth,
    virtual = false,
    sticky = false,
    rowHoverable = true,
    direction: directionProp,
    onScroll,
  } = props;

  const [direction, directionRef] = useTaoDirection(directionProp);
  const holderRef = useRef<HTMLDivElement>(null);
  const itemNodes = useRef(new Map<Key, HTMLElement>());
  const groupNodes = useRef(new Map<Key, HTMLElement>());
  const [scrollTop, setScrollTop] = useState(0);

  const flatEntries = useMemo<FlatEntry<T, K>[]>(() => {
    if (!group) {
      return items.map((item, index) => ({
        kind: 'item',
        item,
        index,
        key: resolveRowKey(item, index, rowKey),
      }));
    }
    const order: K[] = [];
    const buckets = new Map<K, { item: T; index: number }[]>();
    items.forEach((item, index) => {
      const gk = group.key(item);
      const list = buckets.get(gk);
      if (list) list.push({ item, index });
      else {
        order.push(gk);
        buckets.set(gk, [{ item, index }]);
      }
    });
    const out: FlatEntry<T, K>[] = [];
    for (const gk of order) {
      const entries = buckets.get(gk)!;
      out.push({
        kind: 'group',
        groupKey: gk,
        title: group.title
          ? group.title(
              gk,
              entries.map((e) => e.item),
            )
          : String(gk),
      });
      for (const { item, index } of entries) {
        out.push({
          kind: 'item',
          item,
          index,
          key: resolveRowKey(item, index, rowKey),
        });
      }
    }
    return out;
  }, [group, items, rowKey]);

  useImperativeHandle(
    ref,
    () => ({
      scrollTo(config) {
        const holder = holderRef.current;
        if (!holder) return;
        if (typeof config === 'number') {
          holder.scrollTop = config;
          if (virtual) setScrollTop(config);
          return;
        }
        if ('key' in config) {
          const el = itemNodes.current.get(config.key);
          if (el) {
            el.scrollIntoView({
              block: alignToBlock(config.align),
              inline: 'nearest',
            });
          } else if (virtual) {
            const idx = flatEntries.findIndex(
              (entry) => entry.kind === 'item' && entry.key === config.key,
            );
            if (idx >= 0) {
              const nextTop = idx * ITEM_HEIGHT + (config.offset ?? 0);
              holder.scrollTop = nextTop;
              setScrollTop(nextTop);
            }
          }
          return;
        }
        if ('groupKey' in config) {
          const el = groupNodes.current.get(config.groupKey);
          if (el) {
            el.scrollIntoView({
              block: alignToBlock(config.align),
              inline: 'nearest',
            });
          } else if (virtual) {
            const idx = flatEntries.findIndex(
              (entry) =>
                entry.kind === 'group' && entry.groupKey === config.groupKey,
            );
            if (idx >= 0) {
              const nextTop = idx * ITEM_HEIGHT + (config.offset ?? 0);
              holder.scrollTop = nextTop;
              setScrollTop(nextTop);
            }
          }
          return;
        }
        if (config.top !== undefined) {
          holder.scrollTop = config.top;
          if (virtual) setScrollTop(config.top);
        }
        if (config.left !== undefined) {
          holder.scrollLeft =
            !virtual && direction === 'rtl'
              ? -Math.abs(config.left)
              : config.left;
        }
      },
    }),
    [direction, flatEntries, virtual],
  );

  const classes =
    typeof classNames === 'function' ? classNames({ props }) : classNames;
  const semanticStyles =
    typeof styles === 'function' ? styles({ props }) : styles;
  const rawWidth = !virtual ? scrollWidth : undefined;

  const isVirtualActive = virtual && height !== undefined && height > 0;
  const visibleCount = isVirtualActive
    ? Math.ceil(height / ITEM_HEIGHT) + OVERSCAN * 2
    : flatEntries.length;
  const startIndex = isVirtualActive
    ? Math.max(0, Math.floor(scrollTop / ITEM_HEIGHT) - OVERSCAN)
    : 0;
  const endIndex = isVirtualActive
    ? Math.min(flatEntries.length, startIndex + visibleCount)
    : flatEntries.length;
  const renderedEntries = isVirtualActive
    ? flatEntries.slice(startIndex, endIndex)
    : flatEntries;

  const itemStyle: CSSProperties | undefined =
    scrollWidth !== undefined
      ? {
          ...(virtual ? { width: scrollWidth } : { minWidth: scrollWidth }),
          ...semanticStyles?.item,
        }
      : semanticStyles?.item;

  const groupStyle: CSSProperties | undefined =
    scrollWidth !== undefined
      ? {
          ...(virtual ? { width: scrollWidth } : { minWidth: scrollWidth }),
          ...semanticStyles?.groupHeader,
        }
      : semanticStyles?.groupHeader;

  const renderEntry = (entry: FlatEntry<T, K>) => {
    if (entry.kind === 'group') {
      return (
        <div
          key={`group-${String(entry.groupKey)}`}
          ref={(el) => {
            if (el) groupNodes.current.set(entry.groupKey, el);
            else groupNodes.current.delete(entry.groupKey);
          }}
          className={cx(
            `${prefixCls}-group-header`,
            sticky && `${prefixCls}-group-header-sticky`,
            'tao-listy-group-slot',
            classes?.groupHeader,
          )}
          style={groupStyle}
        >
          {entry.title}
        </div>
      );
    }
    return (
      <div
        key={entry.key}
        ref={(el) => {
          if (el) itemNodes.current.set(entry.key, el);
          else itemNodes.current.delete(entry.key);
        }}
        className={cx(
          `${prefixCls}-item`,
          'tao-listy-item-slot',
          classes?.item,
        )}
        style={itemStyle}
      >
        {itemRender(entry.item, entry.index)}
      </div>
    );
  };

  return (
    <div
      ref={directionRef}
      dir={direction}
      data-tao-listy=""
      data-tao-hoverable={rowHoverable ? '' : undefined}
    >
      <div
        ref={holderRef}
        dir={direction === 'rtl' ? 'rtl' : undefined}
        className={cx(prefixCls, classes?.root, rootClassName, className)}
        style={{
          maxHeight: height,
          overflowY: height !== undefined ? 'auto' : undefined,
          overflowX: rawWidth || scrollWidth ? 'auto' : undefined,
          ...semanticStyles?.root,
          ...style,
        }}
        onScroll={(event) => {
          if (isVirtualActive) setScrollTop(event.currentTarget.scrollTop);
          onScroll?.(event);
        }}
      >
        {isVirtualActive ? (
          <div
            style={{
              height: flatEntries.length * ITEM_HEIGHT,
              position: 'relative',
              minWidth: scrollWidth,
            }}
          >
            <div
              style={{
                transform: `translateY(${startIndex * ITEM_HEIGHT}px)`,
              }}
            >
              {renderedEntries.map(renderEntry)}
            </div>
          </div>
        ) : (
          renderedEntries.map(renderEntry)
        )}
      </div>
    </div>
  );
}

export const Listy = forwardRef(ListyRoot) as <
  T = Record<string, unknown>,
  K extends Key = Key,
>(
  props: ListyProps<T, K> & { ref?: Ref<ListyRef> },
) => ReactElement;
