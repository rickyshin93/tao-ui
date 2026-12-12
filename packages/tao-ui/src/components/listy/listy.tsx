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
import { typedKey } from '../../utils/typed-key';
import { getAlignedScrollTop, getVirtualRange } from '../tree/virtual-list';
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
      groupIndex?: number;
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
      const groupIndex = out.length;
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
          groupIndex,
          key: resolveRowKey(item, index, rowKey),
        });
      }
    }
    return out;
  }, [group, items, rowKey]);

  const isVirtualActive = virtual && height !== undefined && height > 0;
  useImperativeHandle(
    ref,
    () => ({
      scrollTo(config) {
        const holder = holderRef.current;
        if (!holder) return;
        const scroll = (top: number) => {
          holder.scrollTop = top;
          if (isVirtualActive) setScrollTop(holder.scrollTop);
        };
        if (typeof config === 'number') {
          scroll(config);
          return;
        }
        if ('key' in config || 'groupKey' in config) {
          const index = flatEntries.findIndex((entry) =>
            'key' in config
              ? entry.kind === 'item' && entry.key === config.key
              : entry.kind === 'group' && entry.groupKey === config.groupKey,
          );
          if (index < 0) return;
          const entry = flatEntries[index];
          const rows = holder.children as HTMLCollectionOf<HTMLElement>;
          const node = isVirtualActive ? undefined : rows[index];
          if (
            node &&
            height === undefined &&
            holder.scrollHeight <= holder.clientHeight
          ) {
            node.scrollIntoView({
              block: alignToBlock(config.align),
              inline: 'nearest',
            });
            return;
          }
          const viewHeight = holder.clientHeight || height || 0;
          const itemHeight = node?.offsetHeight ?? ITEM_HEIGHT;
          const headerHeight =
            sticky && entry.kind === 'item' && entry.groupIndex !== undefined
              ? isVirtualActive
                ? ITEM_HEIGHT
                : rows[entry.groupIndex].offsetHeight
              : 0;
          // A pinned heading moves with the viewport. Its first row stays in flow.
          const itemTop =
            node && sticky && entry.kind === 'group'
              ? rows[index + 1].offsetTop - itemHeight
              : (node?.offsetTop ?? index * ITEM_HEIGHT);
          scroll(
            getAlignedScrollTop({
              itemTop,
              itemHeight,
              align: config.align,
              offset: config.offset,
              inset: headerHeight + itemHeight <= viewHeight ? headerHeight : 0,
              height: viewHeight,
              scrollTop: holder.scrollTop,
              totalHeight: isVirtualActive
                ? flatEntries.length * ITEM_HEIGHT
                : holder.scrollHeight,
            }),
          );
          return;
        }
        if (config.top !== undefined) scroll(config.top);
        if (config.left !== undefined) {
          holder.scrollLeft =
            direction === 'rtl' ? -Math.abs(config.left) : config.left;
        }
      },
    }),
    [direction, flatEntries, height, isVirtualActive, sticky],
  );

  const classes =
    typeof classNames === 'function' ? classNames({ props }) : classNames;
  const semanticStyles =
    typeof styles === 'function' ? styles({ props }) : styles;
  const range = isVirtualActive
    ? getVirtualRange({
        scrollTop,
        height,
        itemHeight: ITEM_HEIGHT,
        count: flatEntries.length,
      })
    : null;
  const renderedEntries = range
    ? flatEntries.slice(range.start, range.end)
    : flatEntries;
  const first = renderedEntries[0];
  // Keep the owning header in the window even when its rows span many screens.
  const pinned =
    range && sticky && first?.kind === 'item' && first.groupIndex !== undefined
      ? flatEntries[first.groupIndex]
      : null;

  const entryStyle: CSSProperties = {
    ...(scrollWidth !== undefined
      ? virtual
        ? { width: scrollWidth }
        : { minWidth: scrollWidth }
      : {}),
    ...(range && { height: ITEM_HEIGHT }),
  };
  const itemStyle = { ...entryStyle, ...semanticStyles?.item };
  const groupStyle = { ...entryStyle, ...semanticStyles?.groupHeader };

  const renderEntry = (entry: FlatEntry<T, K>) => {
    if (entry.kind === 'group') {
      return (
        <div
          key={`group-${typedKey(entry.groupKey)}`}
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
        key={typedKey(entry.key)}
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
          overflowX: scrollWidth ? 'auto' : undefined,
          ...semanticStyles?.root,
          ...style,
        }}
        onScroll={(event) => {
          if (isVirtualActive) setScrollTop(event.currentTarget.scrollTop);
          onScroll?.(event);
        }}
      >
        {range ? (
          <div
            style={{
              height: range.totalHeight,
              position: 'relative',
              minWidth: scrollWidth,
            }}
          >
            <div
              style={{
                position: 'absolute',
                insetInline: 0,
                top: range.offsetTop - (pinned ? ITEM_HEIGHT : 0),
              }}
            >
              {pinned && renderEntry(pinned)}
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
