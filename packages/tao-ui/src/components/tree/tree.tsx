import {
  type AriaAttributes,
  type Component,
  type CSSProperties,
  type DragEvent,
  type FocusEventHandler,
  forwardRef,
  type KeyboardEvent,
  type KeyboardEventHandler,
  type MouseEvent,
  type MouseEventHandler,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefAttributes,
  type UIEventHandler,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTaoDirection } from '../../provider/tao-context';
import { useTaoConfig } from '../../provider/tao-provider';
import { mergeRefs, useCommittedRef } from '../../utils/refs';
import {
  cx,
  type SemanticClassNames,
  type SemanticStyles,
} from '../../utils/semantic';
import { Spinner } from '../spinner/spinner';
import { TreeCheck } from './tree-check';
import {
  allParentKeys,
  arrAdd,
  arrDel,
  buildEntities,
  conductCheck,
  conductExpandParent,
  convertTreeToData,
  existingKeys,
  type FlatTreeNode,
  fillFieldNames,
  flattenTree,
  getDescendantKeys,
  getEntity,
  getNodeChildren,
  getNodeTitle,
  hasKey,
  type TreeEntity,
  toggleConductedCheck,
} from './tree-model';
import type {
  AllowDrop,
  BasicDataNode,
  CheckInfo,
  DataNode,
  DraggableConfig,
  DraggableFn,
  DropIndicatorProps,
  EventDataNode,
  ExpandAction,
  ExpandInfo,
  FieldNames,
  IconType,
  Key,
  LoadInfo,
  NodeDragEventParams,
  NodeMouseEventHandler,
  NodeMouseEventParams,
  ScrollTo,
  SelectInfo,
  TreeInstance,
  TreeNodeProps,
  UseTreeConfig,
} from './tree-types';
import { scrollToRow } from './scroll-to-row';
import { getScrollTopForIndex, getVirtualRange } from './virtual-list';
import './tree.css';

export type {
  AllowDrop,
  AllowDropOptions,
  BasicDataNode,
  CheckInfo,
  DataEntity,
  DataNode,
  DraggableConfig,
  DraggableFn,
  DropIndicatorProps,
  EventDataNode,
  ExpandAction,
  FieldDataNode,
  FieldNames,
  IconType,
  NodeDragEventParams,
  NodeMouseEventParams,
  ScrollTo,
  TreeInstance,
  TreeNodeProps,
  TreeScrollConfig,
  UseTreeConfig,
} from './tree-types';

export type TreeSemanticPart =
  | 'root'
  | 'item'
  | 'itemIcon'
  | 'itemTitle'
  | 'itemSwitcher';
export interface TreeRef {
  scrollTo: ScrollTo;
  nativeElement: HTMLDivElement | null;
}
export type AntTreeNodeProps = TreeNodeProps;
export type AntdTreeNodeAttribute = TreeNodeProps;
export type AntTreeNode = Component<AntTreeNodeProps>;
export type AntTreeNodeCheckedEvent = CheckInfo;
export type AntTreeNodeSelectedEvent = SelectInfo;
export type AntTreeNodeExpandedEvent = ExpandInfo;
export type AntTreeNodeMouseEvent = NodeDragEventParams;
export type TreeNodeNormal = DataNode;
export type TreeLeafIcon = ReactNode | ((props: AntTreeNodeProps) => ReactNode);
export type SwitcherIcon = TreeLeafIcon;

export interface TreeProps<T extends BasicDataNode = DataNode>
  extends AriaAttributes {
  prefixCls?: string;
  className?: string;
  style?: CSSProperties;
  rootClassName?: string;
  /** @deprecated Use styles.root. */
  rootStyle?: CSSProperties;
  classNames?:
    | SemanticClassNames<TreeSemanticPart>
    | ((info: { props: TreeProps<T> }) => SemanticClassNames<TreeSemanticPart>);
  styles?:
    | SemanticStyles<TreeSemanticPart>
    | ((info: { props: TreeProps<T> }) => SemanticStyles<TreeSemanticPart>);
  focusable?: boolean;
  activeKey?: Key | null;
  tabIndex?: number;
  children?: ReactNode;
  treeData?: T[];
  fieldNames?: FieldNames;
  showLine?: boolean | { showLeafIcon: boolean | TreeLeafIcon };
  showIcon?: boolean;
  icon?: IconType;
  selectable?: boolean;
  expandAction?: ExpandAction;
  disabled?: boolean;
  multiple?: boolean;
  checkable?: boolean;
  checkStrictly?: boolean;
  draggable?: DraggableFn | boolean | DraggableConfig;
  defaultExpandParent?: boolean;
  autoExpandParent?: boolean;
  defaultExpandAll?: boolean;
  defaultExpandedKeys?: Key[];
  expandedKeys?: Key[];
  defaultCheckedKeys?: Key[];
  checkedKeys?: Key[] | { checked: Key[]; halfChecked: Key[] };
  defaultSelectedKeys?: Key[];
  selectedKeys?: Key[];
  allowDrop?: AllowDrop<T>;
  titleRender?: (node: T) => ReactNode;
  dropIndicatorRender?: (props: DropIndicatorProps) => ReactNode;
  onMouseDown?: MouseEventHandler<HTMLDivElement>;
  onFocus?: FocusEventHandler<HTMLDivElement>;
  onBlur?: FocusEventHandler<HTMLDivElement>;
  onKeyDown?: KeyboardEventHandler<HTMLDivElement>;
  onContextMenu?: MouseEventHandler<HTMLDivElement>;
  onClick?: NodeMouseEventHandler<T>;
  onDoubleClick?: NodeMouseEventHandler<T>;
  onScroll?: UIEventHandler<HTMLElement>;
  onExpand?: (expandedKeys: Key[], info: ExpandInfo<T>) => void;
  onCheck?: (
    checked: { checked: Key[]; halfChecked: Key[] } | Key[],
    info: CheckInfo<T>,
  ) => void;
  onSelect?: (selectedKeys: Key[], info: SelectInfo<T>) => void;
  onLoad?: (loadedKeys: Key[], info: LoadInfo<T>) => void;
  loadData?: (treeNode: EventDataNode<T>) => Promise<unknown>;
  loadedKeys?: Key[];
  onMouseEnter?: (info: NodeMouseEventParams<T>) => void;
  onMouseLeave?: (info: NodeMouseEventParams<T>) => void;
  onRightClick?: (info: { event: MouseEvent; node: EventDataNode<T> }) => void;
  onDragStart?: (info: NodeDragEventParams<T>) => void;
  onDragEnter?: (
    info: NodeDragEventParams<T> & { expandedKeys: Key[] },
  ) => void;
  onDragOver?: (info: NodeDragEventParams<T>) => void;
  onDragLeave?: (info: NodeDragEventParams<T>) => void;
  onDragEnd?: (info: NodeDragEventParams<T>) => void;
  onDrop?: (
    info: NodeDragEventParams<T> & {
      dragNode: EventDataNode<T>;
      dragNodesKeys: Key[];
      dropPosition: number;
      dropToGap: boolean;
    },
  ) => void;
  onActiveChange?: (key: Key) => void;
  filterTreeNode?: (treeNode: EventDataNode<T>) => boolean;
  /** @deprecated Use filterTreeNode. */
  filterAntTreeNode?: (treeNode: EventDataNode<T>) => boolean;
  /** @deprecated The native tree does not animate expansion. */
  motion?: unknown;
  switcherIcon?: IconType;
  switcherLoadingIcon?: ReactNode;
  blockNode?: boolean;
  /** Viewport height; long trees render only the visible rows. */
  height?: number;
  /** Fixed row height used for virtual scrolling. */
  itemHeight?: number;
  /** @deprecated Horizontal scrolling uses native overflow. */
  scrollWidth?: number;
  itemScrollOffset?: number;
  virtual?: boolean;
  direction?: 'ltr' | 'rtl';
}

type AnyNode = Record<string, unknown> & BasicDataNode;
type AnyProps = TreeProps<AnyNode>;

/** Internal hooks for TreeSelect, which drives the tree from its combobox. */
export interface TreeViewInternals {
  itemIdPrefix?: string;
  renderSwitcher?: (props: TreeNodeProps) => ReactNode;
  rootAttributes?: Record<`data-${string}`, string | boolean | undefined>;
  /** Extra disabled state, e.g. TreeSelect's maxCount. */
  isNodeDisabled?: (node: AnyNode) => boolean;
}

export interface TreeInternalRef extends TreeRef {
  getVisibleNodes: () => FlatTreeNode<AnyNode>[];
  /** Runs the tree's keyboard handling for an external focus owner. */
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}

const INDENT = 24;

function TreeGlyph({
  kind,
}: {
  kind: 'chevron' | 'file' | 'folder' | 'folder-open' | 'grip';
}) {
  return (
    <svg
      data-tao-tree-glyph=""
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {kind === 'chevron' && <path d="m9 6 6 6-6 6" />}
      {kind === 'file' && (
        <>
          <path d="M14 3H6v18h12V7l-4-4Z" />
          <path d="M14 3v5h4" />
        </>
      )}
      {kind === 'folder' && <path d="M3 6h7l2 3h9v11H3V6Z" />}
      {kind === 'folder-open' && (
        <>
          <path d="M3 18V6h7l2 3h8v3" />
          <path d="M6 12h16l-3 8H3l3-8Z" />
        </>
      )}
      {kind === 'grip' && (
        <path
          d="M8 5h.01M16 5h.01M8 12h.01M16 12h.01M8 19h.01M16 19h.01"
          strokeWidth="3"
        />
      )}
    </svg>
  );
}

function renderIcon(icon: IconType | undefined, props: TreeNodeProps) {
  return typeof icon === 'function' ? icon(props) : icon;
}

function isLeafNode(
  isLeaf: boolean | undefined,
  loadData: unknown,
  hasChildren: boolean,
  loaded: boolean,
) {
  if (isLeaf === false) return false;
  return !!(
    isLeaf ||
    (!loadData && !hasChildren) ||
    (loadData && loaded && !hasChildren)
  );
}

function isTitleControl(event: MouseEvent<HTMLElement>) {
  if (
    event.defaultPrevented ||
    !event.currentTarget.contains(event.target as Node)
  )
    return true;
  const control =
    event.target instanceof Element &&
    event.target.closest(
      'button, a[href], input, textarea, select, label, summary, [contenteditable="true"], [role="button"]',
    );
  return !!control && event.currentTarget.contains(control);
}

function sameKeys(a: readonly Key[], b: readonly Key[]) {
  return a.length === b.length && a.every((key, i) => key === b[i]);
}

const EMPTY_KEYS: Key[] = [];

function parseChecked(
  value: TreeProps['checkedKeys'],
): { checked: Key[]; halfChecked: Key[] } | null {
  if (Array.isArray(value)) return { checked: value, halfChecked: EMPTY_KEYS };
  if (value && typeof value === 'object')
    return {
      checked: value.checked ?? EMPTY_KEYS,
      halfChecked: value.halfChecked ?? EMPTY_KEYS,
    };
  return null;
}

type DragState = { key: Key; childKeys: Key[] };
type DropState = { key: Key; position: -1 | 0 | 1; allowed: boolean };

export const TreeView = forwardRef(function TreeView(
  props: AnyProps & { internals?: TreeViewInternals },
  ref: Ref<TreeRef>,
) {
  const config = useTaoConfig();
  const {
    prefixCls = 'tao-tree',
    className,
    style,
    rootClassName,
    rootStyle,
    classNames,
    styles,
    focusable,
    tabIndex = 0,
    children,
    showLine = false,
    showIcon = false,
    icon,
    selectable = true,
    expandAction = false,
    disabled = config.disabled,
    multiple = false,
    checkable = false,
    checkStrictly = false,
    draggable,
    defaultExpandParent = true,
    autoExpandParent = false,
    defaultExpandAll = false,
    allowDrop,
    titleRender,
    dropIndicatorRender,
    loadData,
    filterAntTreeNode,
    filterTreeNode = filterAntTreeNode,
    switcherIcon,
    switcherLoadingIcon,
    blockNode = false,
    height,
    itemHeight = 28,
    itemScrollOffset = 0,
    virtual = true,
    direction: directionProp,
    internals,
  } = props;
  const [direction, directionRef] = useTaoDirection(directionProp);
  const mergedProps = {
    ...props,
    disabled,
    showIcon,
    checkable,
    selectable,
    blockNode,
  };
  const classes =
    typeof classNames === 'function'
      ? classNames({ props: mergedProps })
      : classNames;
  const semanticStyles =
    typeof styles === 'function' ? styles({ props: mergedProps }) : styles;
  const autoId = useId();
  const idPrefix = internals?.itemIdPrefix ?? `${autoId}-node`;

  // ---- data ----
  const fieldNamesKey = JSON.stringify(props.fieldNames ?? {});
  // biome-ignore lint/correctness/useExhaustiveDependencies: field names compare by value.
  const fieldNames = useMemo(
    () => fillFieldNames(props.fieldNames),
    [fieldNamesKey],
  );
  const treeData = useMemo(
    () =>
      (props.treeData as AnyNode[] | undefined) ??
      (convertTreeToData(children) as AnyNode[]),
    [props.treeData, children],
  );
  const entities = useMemo(
    () => buildEntities(treeData, fieldNames),
    [treeData, fieldNames],
  );

  // ---- expanded ----
  const expandParent = autoExpandParent || defaultExpandParent;
  const [innerExpanded, setInnerExpanded] = useState<Key[]>(() => {
    if (props.expandedKeys)
      return expandParent
        ? conductExpandParent(props.expandedKeys, entities)
        : props.expandedKeys;
    if (defaultExpandAll) return allParentKeys(entities);
    if (props.defaultExpandedKeys)
      return expandParent
        ? conductExpandParent(props.defaultExpandedKeys, entities)
        : props.defaultExpandedKeys;
    return [];
  });
  const expandEntities =
    autoExpandParent && props.expandedKeys ? entities : undefined;
  const [expandedSync, setExpandedSync] = useState(() => ({
    source: props.expandedKeys,
    auto: autoExpandParent,
    expandEntities,
    value: innerExpanded,
  }));
  let syncedExpanded = expandedSync;
  if (
    props.expandedKeys !== undefined &&
    (expandedSync.source !== props.expandedKeys ||
      expandedSync.auto !== autoExpandParent ||
      expandedSync.expandEntities !== expandEntities)
  ) {
    syncedExpanded = {
      source: props.expandedKeys,
      auto: autoExpandParent,
      expandEntities,
      value: autoExpandParent
        ? conductExpandParent(props.expandedKeys, entities)
        : props.expandedKeys,
    };
    setExpandedSync(syncedExpanded);
  }
  const expandedControlled = props.expandedKeys !== undefined;
  const expandedKeys = expandedControlled
    ? syncedExpanded.value
    : innerExpanded;
  const expandedKeySet = useMemo(
    () => new Set(expandedKeys.map(String)),
    [expandedKeys],
  );

  // ---- selected ----
  const [innerSelected, setInnerSelected] = useState<Key[]>(
    props.defaultSelectedKeys ?? [],
  );
  const rawSelected = props.selectedKeys ?? innerSelected;
  const selectedKeys = useMemo(
    () => (!selectable ? [] : multiple ? rawSelected : rawSelected.slice(0, 1)),
    [rawSelected, selectable, multiple],
  );
  const selectedKeySet = useMemo(
    () => new Set(selectedKeys.map(String)),
    [selectedKeys],
  );

  // ---- checked ----
  const [innerChecked, setInnerChecked] = useState(
    () =>
      parseChecked(props.defaultCheckedKeys) ?? {
        checked: EMPTY_KEYS,
        halfChecked: EMPTY_KEYS,
      },
  );
  const checkedSource = parseChecked(props.checkedKeys) ?? innerChecked;
  const checkedInput = checkedSource.checked;
  const halfCheckedInput = checkedSource.halfChecked;
  const { checkedKeys, halfCheckedKeys } = useMemo(() => {
    if (!checkable)
      return { checkedKeys: EMPTY_KEYS, halfCheckedKeys: EMPTY_KEYS };
    if (checkStrictly)
      return {
        checkedKeys: checkedInput,
        halfCheckedKeys: halfCheckedInput,
      };
    return conductCheck(checkedInput, true, entities);
  }, [checkable, checkStrictly, checkedInput, halfCheckedInput, entities]);
  const checkedKeySet = useMemo(
    () => new Set(checkedKeys.map(String)),
    [checkedKeys],
  );
  const halfCheckedKeySet = useMemo(
    () => new Set(halfCheckedKeys.map(String)),
    [halfCheckedKeys],
  );

  // ---- loading ----
  const [innerLoaded, setInnerLoaded] = useState<Key[]>([]);
  const loadedKeys = props.loadedKeys ?? innerLoaded;
  const loadedKeySet = useMemo(
    () => new Set(loadedKeys.map(String)),
    [loadedKeys],
  );
  const [loadingKeys, setLoadingKeys] = useState<Key[]>([]);
  const loadingKeySet = useMemo(
    () => new Set(loadingKeys.map(String)),
    [loadingKeys],
  );
  const loadingRef = useRef(new Set<string>());
  const loadedRef = useCommittedRef(loadedKeys);

  // ---- active ----
  const [innerActive, setInnerActive] = useState<Key | null>(null);
  const activeKey =
    props.activeKey !== undefined ? props.activeKey : innerActive;

  // ---- drag ----
  const [drag, setDrag] = useState<DragState | null>(null);
  const [drop, setDrop] = useState<DropState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const dropRef = useRef<DropState | null>(null);
  const expandTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flattenNodes = useMemo(
    () => flattenTree(entities, expandedKeys),
    [entities, expandedKeys],
  );

  // ---- node state ----
  const dropKeyId = drop ? String(drop.key) : null;
  const activeKeyId = activeKey !== null ? String(activeKey) : null;
  const nodeProps = (entity: TreeEntity<AnyNode>): TreeNodeProps => {
    const { key, node } = entity;
    const id = String(key);
    const hasChildren = !!getNodeChildren(node, fieldNames)?.length;
    const loaded = loadedKeySet.has(id);
    const title = getNodeTitle(node, fieldNames) as TreeNodeProps['title'];
    const isDropTarget = dropKeyId !== null && dropKeyId === id;
    return {
      ...(node as unknown as TreeNodeProps),
      eventKey: key,
      title,
      data: node as unknown as DataNode,
      expanded: expandedKeySet.has(id),
      selected: selectedKeySet.has(id),
      checked: checkedKeySet.has(id),
      halfChecked: halfCheckedKeySet.has(id),
      loaded,
      loading: loadingKeySet.has(id),
      dragOver: isDropTarget && drop!.position === 0,
      dragOverGapTop: isDropTarget && drop!.position === -1,
      dragOverGapBottom: isDropTarget && drop!.position === 1,
      pos: entity.pos,
      active: activeKeyId !== null && activeKeyId === id,
      isLeaf: isLeafNode(node.isLeaf, loadData, hasChildren, loaded),
      disabled:
        disabled || !!node.disabled || !!internals?.isNodeDisabled?.(node),
      checkable: checkable && node.checkable !== false,
      selectable: node.selectable ?? selectable,
    };
  };
  const eventNode = (entity: TreeEntity<AnyNode>): EventDataNode<AnyNode> => {
    const state = nodeProps(entity);
    const result = {
      ...entity.node,
      expanded: !!state.expanded,
      selected: !!state.selected,
      checked: !!state.checked,
      loaded: !!state.loaded,
      loading: !!state.loading,
      halfChecked: !!state.halfChecked,
      dragOver: !!state.dragOver,
      dragOverGapTop: !!state.dragOverGapTop,
      dragOverGapBottom: !!state.dragOverGapBottom,
      pos: entity.pos,
      active: !!state.active,
      key: entity.key,
    } as EventDataNode<AnyNode>;
    if (!('props' in result))
      Object.defineProperty(result, 'props', { get: () => state });
    return result;
  };
  const entityOf = (key: Key) => getEntity(entities, key);
  const nodesOf = (keys: readonly Key[]) =>
    keys.flatMap((key) => {
      const entity = entityOf(key);
      return entity ? [entity.node] : [];
    });

  // ---- actions ----
  const setExpanded = (next: Key[]) => {
    if (!expandedControlled) setInnerExpanded(next);
  };

  const loadNode = (entity: TreeEntity<AnyNode>) => {
    const key = entity.key;
    const id = String(key);
    if (
      !loadData ||
      hasKey(loadedRef.current, key) ||
      loadingRef.current.has(id)
    )
      return null;
    loadingRef.current.add(id);
    setLoadingKeys((keys) => arrAdd(keys, key));
    const node = eventNode(entity);
    return Promise.resolve()
      .then(() => loadData(node))
      .then(() => {
        const next = arrAdd(loadedRef.current, key);
        loadedRef.current = next;
        props.onLoad?.([...next], { event: 'load', node });
        if (props.loadedKeys === undefined) setInnerLoaded(next);
      })
      .finally(() => {
        loadingRef.current.delete(id);
        setLoadingKeys((keys) => arrDel(keys, key));
      });
  };

  const expandedRef = useCommittedRef(expandedKeys);
  const toggleExpand = (
    entity: TreeEntity<AnyNode>,
    nativeEvent?: MouseEvent | KeyboardEvent,
  ) => {
    if (disabled) return;
    const key = entity.key;
    const target = !expandedKeySet.has(String(key));
    const next = target ? [...expandedKeys, key] : arrDel(expandedKeys, key);
    setExpanded(next);
    props.onExpand?.([...next], {
      node: eventNode(entity),
      expanded: target,
      nativeEvent: nativeEvent?.nativeEvent as unknown as MouseEvent,
    });
    if (target && loadData) {
      loadNode(entity)?.catch(() => {
        // A failed load closes the node it tried to open.
        const restored = arrDel(expandedRef.current, key);
        setExpanded(restored);
      });
    }
  };

  // Expanded nodes without children load as soon as they are visible.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only newly visible rows trigger loads.
  useEffect(() => {
    if (!loadData) return;
    for (const row of flattenNodes) {
      const { isLeaf, expanded, loaded } = nodeProps(row.entity);
      if (
        expanded &&
        !isLeaf &&
        !loaded &&
        !getNodeChildren(row.data, fieldNames)?.length
      )
        loadNode(row.entity)?.catch(() => {});
    }
  }, [flattenNodes, !loadData]);

  const selectNode = (
    entity: TreeEntity<AnyNode>,
    nativeEvent?: MouseEvent | KeyboardEvent,
  ) => {
    const key = entity.key;
    const target = !selectedKeySet.has(String(key));
    let next: Key[];
    if (!target) next = arrDel(selectedKeys, key);
    else if (!multiple) next = [key];
    else next = [...selectedKeys, key];
    if (props.selectedKeys === undefined) setInnerSelected(next);
    props.onSelect?.([...next], {
      event: 'select',
      selected: target,
      node: eventNode(entity),
      selectedNodes: nodesOf(next),
      nativeEvent: nativeEvent?.nativeEvent as unknown as MouseEvent,
    });
  };

  const checkNode = (
    entity: TreeEntity<AnyNode>,
    checked: boolean,
    nativeEvent?: MouseEvent | KeyboardEvent,
  ) => {
    const key = entity.key;
    const base = {
      event: 'check' as const,
      node: eventNode(entity),
      checked,
      nativeEvent: nativeEvent?.nativeEvent as unknown as MouseEvent,
    };
    if (checkStrictly) {
      const nextChecked = checked
        ? arrAdd(checkedKeys, key)
        : arrDel(checkedKeys, key);
      const nextHalf = arrDel(halfCheckedKeys, key);
      if (props.checkedKeys === undefined)
        setInnerChecked({ checked: nextChecked, halfChecked: nextHalf });
      props.onCheck?.(
        { checked: [...nextChecked], halfChecked: [...nextHalf] },
        { ...base, checkedNodes: nodesOf(nextChecked) },
      );
      return;
    }
    const result = toggleConductedCheck(checkedKeys, key, checked, entities);
    if (props.checkedKeys === undefined)
      setInnerChecked({ checked: result.checkedKeys, halfChecked: [] });
    const checkedEntities = existingKeys(result.checkedKeys, entities).flatMap(
      (item) => {
        const found = entityOf(item);
        return found ? [found] : [];
      },
    );
    props.onCheck?.([...result.checkedKeys], {
      ...base,
      checkedNodes: checkedEntities.map((item) => item.node),
      checkedNodesPositions: checkedEntities.map((item) => ({
        node: item.node,
        pos: item.pos,
      })),
      halfCheckedKeys: [...result.halfCheckedKeys],
    });
  };

  const canCheck = (state: TreeNodeProps) =>
    checkable &&
    !state.disabled &&
    state.checkable !== false &&
    !state.disableCheckbox;
  const canSelect = (state: TreeNodeProps) =>
    !!state.selectable && !state.disabled;

  // ---- active / keyboard ----
  const changeActive = (key: Key | null) => {
    if (activeKey === key) return;
    if (props.activeKey === undefined) setInnerActive(key);
    if (key !== null) scrollTo({ key, offset: itemScrollOffset });
    props.onActiveChange?.(key as Key);
  };
  const offsetActive = (offset: number) => {
    const count = flattenNodes.length;
    if (!count) return;
    let index = flattenNodes.findIndex(
      (row) => activeKey !== null && String(row.key) === String(activeKey),
    );
    if (index === -1 && offset < 0) index = count;
    index = (index + offset + count) % count;
    changeActive(flattenNodes[index]?.key ?? null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) {
      props.onKeyDown?.(event);
      return;
    }
    const rtl = direction === 'rtl';
    const key =
      rtl && event.key === 'ArrowLeft'
        ? 'ArrowRight'
        : rtl && event.key === 'ArrowRight'
          ? 'ArrowLeft'
          : event.key;
    switch (key) {
      case 'ArrowUp':
        offsetActive(-1);
        event.preventDefault();
        break;
      case 'ArrowDown':
        offsetActive(1);
        event.preventDefault();
        break;
      case 'Home':
        changeActive(flattenNodes[0]?.key ?? null);
        event.preventDefault();
        break;
      case 'End':
        changeActive(flattenNodes[flattenNodes.length - 1]?.key ?? null);
        event.preventDefault();
        break;
    }
    const row =
      activeKey === null
        ? undefined
        : flattenNodes.find((item) => String(item.key) === String(activeKey));
    if (row) {
      const state = nodeProps(row.entity);
      const expandable = !state.isLeaf;
      switch (key) {
        case 'ArrowLeft':
          if (expandable && state.expanded) toggleExpand(row.entity, event);
          else if (row.parent) changeActive(row.parent.key);
          event.preventDefault();
          break;
        case 'ArrowRight':
          if (expandable && !state.expanded) toggleExpand(row.entity, event);
          else if (row.entity.children?.length)
            changeActive(row.entity.children[0].key);
          event.preventDefault();
          break;
        case 'Enter':
          if (expandable) {
            event.preventDefault();
            toggleExpand(row.entity, event);
          } else if (canCheck(state)) {
            if (!state.checked) {
              event.preventDefault();
              checkNode(row.entity, true, event);
            }
          } else if (!checkable && canSelect(state) && !state.selected) {
            event.preventDefault();
            selectNode(row.entity, event);
          }
          break;
        case ' ':
          if (canCheck(state)) {
            event.preventDefault();
            checkNode(row.entity, !state.checked, event);
          } else if (!checkable && canSelect(state)) {
            event.preventDefault();
            selectNode(row.entity, event);
          }
          break;
      }
    }
    props.onKeyDown?.(event);
  };

  // ---- scrolling ----
  const listRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const isVirtual = !!height && virtual !== false;
  const [scrollTop, setScrollTop] = useState(0);
  const pendingScroll = useRef<
    { key: Key; align?: 'top' | 'bottom' | 'auto'; offset?: number } | undefined
  >(undefined);
  const flattenRef = useCommittedRef(flattenNodes);

  const scrollToIndex = (
    index: number,
    align?: 'top' | 'bottom' | 'auto',
    offset?: number,
  ) => {
    const list = listRef.current;
    if (!list || index < 0) return;
    if (isVirtual && height) {
      const next = getScrollTopForIndex({
        index,
        align,
        offset,
        itemHeight,
        height,
        scrollTop: list.scrollTop,
        count: flattenRef.current.length,
      });
      list.scrollTop = next;
      setScrollTop(next);
      return;
    }
    const row = list.querySelector<HTMLElement>(
      `[data-tao-tree-index="${index}"]`,
    );
    if (!row) return;
    if (height) scrollToRow(list, row, align, offset);
    else
      row.scrollIntoView?.({
        block:
          align === 'top' ? 'start' : align === 'bottom' ? 'end' : 'nearest',
      });
  };
  const scrollToKey = (
    key: Key,
    align?: 'top' | 'bottom' | 'auto',
    offset?: number,
  ) =>
    scrollToIndex(
      flattenRef.current.findIndex((row) => String(row.key) === String(key)),
      align,
      offset,
    );

  const scrollTo: ScrollTo = (scroll) => {
    if (scroll == null) return;
    if (typeof scroll === 'number') {
      if (listRef.current) listRef.current.scrollTop = scroll;
      setScrollTop(scroll);
      return;
    }
    if ('index' in scroll) {
      scrollToIndex(scroll.index, scroll.align, scroll.offset);
      return;
    }
    if (scroll.autoExpand) {
      const ancestors = (entityOf(scroll.key)?.nodes.length ?? 0) > 1;
      if (ancestors) {
        const parents = conductExpandParent(
          [entityOf(scroll.key)?.parent?.key as Key],
          entities,
        );
        const next = conductExpandParent(
          [...expandedRef.current, ...parents],
          entities,
        );
        if (!sameKeys(next, expandedRef.current)) {
          setExpanded(next);
          pendingScroll.current = scroll;
          return;
        }
      }
    }
    scrollToKey(scroll.key, scroll.align, scroll.offset);
  };
  useLayoutEffect(() => {
    const pending = pendingScroll.current;
    if (!pending) return;
    pendingScroll.current = undefined;
    scrollToKey(pending.key, pending.align, pending.offset);
  });

  const scrollToRef = useCommittedRef(scrollTo);
  const keyDownRef = useCommittedRef(handleKeyDown);
  useImperativeHandle(
    ref,
    (): TreeInternalRef => ({
      scrollTo: (scroll) => scrollToRef.current(scroll),
      get nativeElement() {
        return rootRef.current;
      },
      getVisibleNodes: () => flattenRef.current,
      onKeyDown: (event) =>
        keyDownRef.current(event as KeyboardEvent<HTMLDivElement>),
    }),
    [scrollToRef, keyDownRef, flattenRef],
  );

  // ---- focus ----
  const mouseFocus = useRef(false);
  useEffect(() => {
    const up = () => {
      mouseFocus.current = false;
    };
    window.addEventListener('mouseup', up);
    return () => window.removeEventListener('mouseup', up);
  }, []);

  // ---- drag & drop ----
  const dragConfig: DraggableConfig | null = !draggable
    ? null
    : typeof draggable === 'function'
      ? { nodeDraggable: draggable }
      : typeof draggable === 'object'
        ? draggable
        : {};
  const resetDrop = () => {
    clearTimeout(expandTimer.current);
    dropRef.current = null;
    setDrop(null);
  };
  const cleanDrag = () => {
    resetDrop();
    dragRef.current = null;
    setDrag(null);
  };
  const isDragging = !!drag;
  // biome-ignore lint/correctness/useExhaustiveDependencies: cleanDrag only writes to refs and state setters.
  useEffect(() => {
    if (!isDragging) return;
    const end = () => cleanDrag();
    window.addEventListener('dragend', end);
    return () => window.removeEventListener('dragend', end);
  }, [isDragging]);
  useEffect(() => () => clearTimeout(expandTimer.current), []);

  const computeDrop = (
    event: DragEvent<HTMLDivElement>,
    entity: TreeEntity<AnyNode>,
  ): DropState | null => {
    const current = dragRef.current;
    if (!current) return null;
    const rect = event.currentTarget.getBoundingClientRect();
    let position: -1 | 0 | 1 = 0;
    if (rect.height > 0) {
      const y = event.clientY - rect.top;
      position = y < rect.height / 4 ? -1 : y > (rect.height * 3) / 4 ? 1 : 0;
    }
    const dragEntity = entityOf(current.key);
    const self =
      String(entity.key) === String(current.key) ||
      hasKey(current.childKeys, entity.key);
    const allowed =
      !!dragEntity &&
      !self &&
      (allowDrop?.({
        dragNode: dragEntity.node,
        dropNode: entity.node,
        dropPosition: position,
      }) ??
        true);
    return { key: entity.key, position, allowed };
  };

  const rowDragHandlers = (entity: TreeEntity<AnyNode>, canDrag: boolean) =>
    !dragConfig
      ? {}
      : {
          draggable: canDrag,
          onDragStart: (event: DragEvent<HTMLDivElement>) => {
            if (!canDrag) return;
            event.stopPropagation();
            try {
              event.dataTransfer?.setData?.('text/plain', '');
            } catch {
              // Some browsers refuse data during synthetic drags.
            }
            const state = {
              key: entity.key,
              childKeys: getDescendantKeys(entities, entity.key),
            };
            dragRef.current = state;
            setDrag(state);
            setExpanded(arrDel(expandedKeys, entity.key));
            props.onDragStart?.({ event, node: eventNode(entity) });
          },
          onDragEnter: (event: DragEvent<HTMLDivElement>) => {
            event.preventDefault();
            event.stopPropagation();
            const next = computeDrop(event, entity);
            if (!next) return;
            if (!next.allowed) {
              resetDrop();
              return;
            }
            dropRef.current = next;
            setDrop(next);
            clearTimeout(expandTimer.current);
            if (entity.children?.length && !hasKey(expandedKeys, entity.key)) {
              const nativeEvent = event.nativeEvent;
              expandTimer.current = setTimeout(() => {
                if (!dragRef.current) return;
                const expanded = arrAdd(expandedRef.current, entity.key);
                setExpanded(expanded);
                props.onExpand?.([...expanded], {
                  node: eventNode(entity),
                  expanded: true,
                  nativeEvent: nativeEvent as unknown as MouseEvent,
                });
              }, 800);
            }
            props.onDragEnter?.({
              event,
              node: eventNode(entity),
              expandedKeys: [...expandedKeys],
            });
          },
          onDragOver: (event: DragEvent<HTMLDivElement>) => {
            event.stopPropagation();
            const next = computeDrop(event, entity);
            if (!next) return;
            if (next.allowed) {
              event.preventDefault();
              const current = dropRef.current;
              if (
                !current ||
                String(current.key) !== String(next.key) ||
                current.position !== next.position
              ) {
                dropRef.current = next;
                setDrop(next);
              }
            } else if (dropRef.current) resetDrop();
            props.onDragOver?.({ event, node: eventNode(entity) });
          },
          onDragLeave: (event: DragEvent<HTMLDivElement>) => {
            event.stopPropagation();
            if (
              !event.currentTarget.contains(event.relatedTarget as Node | null)
            ) {
              if (
                dropRef.current &&
                String(dropRef.current.key) === String(entity.key)
              )
                resetDrop();
            }
            props.onDragLeave?.({ event, node: eventNode(entity) });
          },
          onDragEnd: (event: DragEvent<HTMLDivElement>) => {
            event.stopPropagation();
            cleanDrag();
            props.onDragEnd?.({ event, node: eventNode(entity) });
          },
          onDrop: (event: DragEvent<HTMLDivElement>) => {
            event.preventDefault();
            event.stopPropagation();
            const current = dragRef.current;
            const target = dropRef.current ?? computeDrop(event, entity);
            if (!current || !target?.allowed) {
              cleanDrag();
              return;
            }
            const targetEntity = entityOf(target.key);
            const dragEntity = entityOf(current.key);
            cleanDrag();
            if (!targetEntity || !dragEntity) return;
            const index = Number(targetEntity.pos.split('-').at(-1));
            props.onDrop?.({
              event,
              node: eventNode(targetEntity),
              dragNode: eventNode(dragEntity),
              dragNodesKeys: [current.key, ...current.childKeys],
              dropPosition: target.position + index,
              dropToGap: target.position !== 0,
            });
          },
        };

  // ---- rendering ----
  const leafIcon = typeof showLine === 'object' ? showLine.showLeafIcon : false;
  const defaultSwitcher = (state: TreeNodeProps): ReactNode | false => {
    const custom = state.switcherIcon ?? switcherIcon;
    let content: ReactNode;
    if (state.loading) {
      content = switcherLoadingIcon ?? <Spinner size="small" />;
    } else if (state.isLeaf) {
      content =
        leafIcon === true ? (
          <TreeGlyph kind="file" />
        ) : typeof leafIcon === 'function' ? (
          leafIcon(state)
        ) : (
          leafIcon
        );
    } else if (custom !== undefined) {
      content = renderIcon(custom, state);
      if (content === false) return false;
    } else if (showLine) {
      content = (
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M8 12h8" />
          {!state.expanded && <path d="M12 8v8" />}
        </svg>
      );
    } else {
      content = <TreeGlyph kind="chevron" />;
    }
    return (
      <span
        data-tao-tree-switcher=""
        data-tao-expanded={state.expanded || undefined}
        data-tao-leaf={state.isLeaf || undefined}
        data-tao-loading={state.loading || undefined}
        data-tao-custom={custom !== undefined || undefined}
      >
        {content}
      </span>
    );
  };

  const renderRow = (row: FlatTreeNode<AnyNode>, index: number) => {
    const { entity } = row;
    const node = entity.node;
    const state = nodeProps(entity);
    const id = `${idPrefix}-${encodeURIComponent(String(row.key))}`;
    const titleId = `${id}-title`;
    const title =
      typeof state.title === 'function'
        ? state.title(node as unknown as DataNode)
        : state.title;
    const titleNode = titleRender ? titleRender(node) : title;
    const isDraggable =
      !!dragConfig &&
      !state.disabled &&
      (!dragConfig.nodeDraggable ||
        dragConfig.nodeDraggable(node as unknown as DataNode));
    const filtered = !!filterTreeNode?.(eventNode(entity));
    const switcherContent = internals?.renderSwitcher
      ? internals.renderSwitcher(state)
      : defaultSwitcher(state);
    const showCheckbox = checkable && node.checkable !== false;
    const checkDisabled = !!state.disabled || !!node.disableCheckbox;
    const iconNode = showIcon ? renderIcon(node.icon ?? icon, state) : null;
    const selectedLook = !!state.selected;
    const lastLeaf = !!state.isLeaf && row.isEnd[row.isEnd.length - 1];

    const onContentClick = (event: MouseEvent<HTMLSpanElement>) => {
      if (isTitleControl(event)) return;
      props.onClick?.(event, eventNode(entity));
      if (event.defaultPrevented) return;
      if (
        expandAction === 'click' &&
        !state.isLeaf &&
        !event.shiftKey &&
        !event.metaKey &&
        !event.ctrlKey
      )
        toggleExpand(entity, event);
      if (state.selectable) {
        if (canSelect(state)) selectNode(entity, event);
      } else if (showCheckbox && !checkDisabled) {
        checkNode(entity, !state.checked, event);
      }
    };

    return (
      // biome-ignore lint/a11y/useFocusableInteractive: the tree uses aria-activedescendant for focus.
      <div
        key={String(row.key)}
        id={id}
        role="treeitem"
        aria-level={row.level + 1}
        aria-expanded={state.isLeaf ? undefined : !!state.expanded}
        aria-selected={selectable ? selectedLook : undefined}
        aria-disabled={state.disabled || undefined}
        data-tao-tree-node=""
        data-tao-tree-index={index}
        data-tao-active={state.active || undefined}
        data-tao-filter-node={filtered || undefined}
        data-tao-leaf-last={lastLeaf || undefined}
        data-tao-dragging={
          (!!drag && String(drag.key) === String(row.key)) || undefined
        }
        data-tao-drag-over={state.dragOver || undefined}
        data-tao-drag-over-gap-top={state.dragOverGapTop || undefined}
        data-tao-drag-over-gap-bottom={state.dragOverGapBottom || undefined}
        className={cx(node.className, classes?.item)}
        style={{
          ...node.style,
          ...(isVirtual ? { height: itemHeight, minHeight: 0 } : undefined),
          ...semanticStyles?.item,
        }}
        {...rowDragHandlers(entity, isDraggable)}
      >
        <span data-tao-tree-indent="" aria-hidden="true">
          {row.isStart.slice(0, -1).map((_, level) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: indent units are positional.
              key={level}
              data-tao-tree-indent-unit=""
              data-tao-start={row.isStart[level] || undefined}
              data-tao-end={row.isEnd[level] || undefined}
            />
          ))}
        </span>
        {isDraggable &&
        dragConfig?.icon !== false &&
        dragConfig?.icon != null ? (
          <span data-tao-tree-drag-handle="">{dragConfig.icon}</span>
        ) : null}
        {switcherContent !== false && (
          // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: keyboard expansion lives on the tree.
          <span
            data-tao-tree-switcher-slot=""
            data-tao-noop={state.isLeaf || undefined}
            className={cx(classes?.itemSwitcher)}
            style={semanticStyles?.itemSwitcher}
            onClick={(event) => {
              if (!state.isLeaf) toggleExpand(entity, event);
            }}
          >
            {switcherContent}
          </span>
        )}
        {showCheckbox && (
          // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/useSemanticElements: Space toggles the active node from the tree.
          <span
            role="checkbox"
            tabIndex={-1}
            aria-checked={state.halfChecked ? 'mixed' : !!state.checked}
            aria-disabled={checkDisabled || undefined}
            aria-labelledby={titleId}
            data-tao-tree-checkbox=""
            onClick={(event) => {
              if (!checkDisabled) checkNode(entity, !state.checked, event);
            }}
          >
            <TreeCheck />
          </span>
        )}
        {/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: keyboard selection lives on the tree. */}
        <span
          data-tao-tree-node-content=""
          data-tao-selected={selectedLook || undefined}
          title={typeof title === 'string' ? title : undefined}
          onClick={onContentClick}
          onDoubleClick={(event) => {
            if (isTitleControl(event)) return;
            props.onDoubleClick?.(event, eventNode(entity));
            if (
              !event.defaultPrevented &&
              expandAction === 'doubleClick' &&
              !state.isLeaf
            )
              toggleExpand(entity, event);
          }}
          onContextMenu={(event) => {
            props.onRightClick?.({ event, node: eventNode(entity) });
          }}
          onMouseEnter={(event) =>
            props.onMouseEnter?.({ event, node: eventNode(entity) })
          }
          onMouseLeave={(event) =>
            props.onMouseLeave?.({ event, node: eventNode(entity) })
          }
        >
          {iconNode != null && iconNode !== false && (
            <span
              data-tao-tree-icon=""
              className={cx(classes?.itemIcon)}
              style={semanticStyles?.itemIcon}
            >
              {iconNode}
            </span>
          )}
          <span
            id={titleId}
            data-tao-tree-title=""
            className={cx(classes?.itemTitle)}
            style={semanticStyles?.itemTitle}
          >
            {titleNode}
          </span>
        </span>
        {drop && String(drop.key) === String(row.key) && dropIndicatorRender
          ? dropIndicatorRender({
              dropPosition: drop.position,
              dropLevelOffset: 0,
              indent: INDENT,
              prefixCls,
              direction,
            })
          : null}
      </div>
    );
  };

  const range =
    isVirtual && height
      ? getVirtualRange({
          scrollTop,
          height,
          itemHeight,
          count: flattenNodes.length,
        })
      : null;
  const renderedRows = range
    ? flattenNodes.slice(range.start, range.end)
    : flattenNodes;
  const activeRow =
    activeKey === null
      ? undefined
      : renderedRows.find((row) => String(row.key) === String(activeKey));

  const rootMergedRef = useMemo(
    () => mergeRefs(rootRef, directionRef),
    [directionRef],
  );
  const ariaProps: AriaAttributes = {};
  for (const [name, value] of Object.entries(props))
    if (name.startsWith('aria-'))
      (ariaProps as Record<string, unknown>)[name] = value;

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: forwards the public onContextMenu prop.
    <div
      ref={rootMergedRef}
      {...internals?.rootAttributes}
      data-tao-tree=""
      data-tao-block={blockNode || undefined}
      data-tao-show-line={Boolean(showLine) || undefined}
      data-tao-disabled={disabled || undefined}
      data-tao-selectable={selectable || undefined}
      data-tao-size={config.size}
      dir={direction}
      className={cx(className, rootClassName, classes?.root)}
      style={{ ...rootStyle, ...semanticStyles?.root }}
      onContextMenu={props.onContextMenu}
    >
      <div
        ref={listRef}
        role="tree"
        id={internals?.itemIdPrefix}
        {...ariaProps}
        aria-multiselectable={multiple || undefined}
        aria-activedescendant={
          activeRow
            ? `${idPrefix}-${encodeURIComponent(String(activeRow.key))}`
            : undefined
        }
        tabIndex={focusable === false || disabled ? undefined : tabIndex}
        data-tao-tree-list=""
        data-tao-virtual={isVirtual || undefined}
        style={
          height
            ? {
                maxHeight: height,
                overflowY: 'auto',
                ...style,
              }
            : style
        }
        onScroll={(event) => {
          if (isVirtual) setScrollTop(event.currentTarget.scrollTop);
          props.onScroll?.(event);
        }}
        onKeyDown={(event) => {
          if (event.defaultPrevented || event.target !== event.currentTarget)
            props.onKeyDown?.(event);
          else handleKeyDown(event);
        }}
        onMouseDown={(event) => {
          mouseFocus.current = true;
          props.onMouseDown?.(event);
        }}
        onFocus={(event) => {
          if (
            event.target === event.currentTarget &&
            !mouseFocus.current &&
            !disabled &&
            activeKey === null
          ) {
            let visibleSelected: Key | undefined;
            if (selectedKeys.length) {
              const visibleKeys = new Set(
                flattenNodes.map((row) => String(row.key)),
              );
              visibleSelected = selectedKeys.find((key) =>
                visibleKeys.has(String(key)),
              );
            }
            changeActive(visibleSelected ?? flattenNodes[0]?.key ?? null);
          }
          props.onFocus?.(event);
        }}
        onBlur={(event) => {
          if (event.target === event.currentTarget) changeActive(null);
          props.onBlur?.(event);
        }}
      >
        {range ? (
          <div
            data-tao-tree-virtual-holder=""
            style={{ height: range.totalHeight, position: 'relative' }}
          >
            <div
              style={{
                position: 'absolute',
                insetInline: 0,
                top: 0,
                transform: `translateY(${range.offsetTop}px)`,
              }}
            >
              {renderedRows.map((row, offset) =>
                renderRow(row, range.start + offset),
              )}
            </div>
          </div>
        ) : (
          flattenNodes.map(renderRow)
        )}
      </div>
    </div>
  );
});

const TreeBase = forwardRef<TreeRef, AnyProps>((props, ref) => {
  const { draggable, dropIndicatorRender } = props;
  const dragConfig: DraggableConfig | false = !draggable
    ? false
    : {
        icon: (
          <span data-tao-tree-drag-icon="">
            <TreeGlyph kind="grip" />
          </span>
        ),
        ...(typeof draggable === 'function'
          ? { nodeDraggable: draggable }
          : typeof draggable === 'object'
            ? draggable
            : {}),
      };
  return (
    <TreeView
      {...props}
      ref={ref}
      draggable={dragConfig}
      dropIndicatorRender={
        dropIndicatorRender ??
        (({ dropPosition, dropLevelOffset, indent, direction }) => (
          <span
            data-tao-tree-drop=""
            style={{
              [direction === 'rtl' ? 'right' : 'left']:
                -dropLevelOffset * indent + (dropPosition === 0 ? indent : 0),
              [direction === 'rtl' ? 'left' : 'right']: 0,
              [dropPosition === -1 ? 'top' : 'bottom']: -2,
            }}
          />
        ))
      }
    />
  );
});
TreeBase.displayName = 'Tree';

export type DirectoryTreeExpandAction = false | 'click' | 'doubleClick';
export interface DirectoryTreeProps<T extends BasicDataNode = DataNode>
  extends TreeProps<T> {
  expandAction?: DirectoryTreeExpandAction;
}

const DirectoryTreeBase = forwardRef<TreeRef, DirectoryTreeProps<AnyNode>>(
  (props, ref) => {
    const {
      defaultExpandAll,
      defaultExpandedKeys = [],
      defaultExpandParent = true,
    } = props;
    const fieldNamesKey = JSON.stringify(props.fieldNames ?? {});
    // biome-ignore lint/correctness/useExhaustiveDependencies: field names compare by value.
    const entities = useMemo(
      () =>
        buildEntities(
          (props.treeData as AnyNode[] | undefined) ??
            (convertTreeToData(props.children) as AnyNode[]),
          fillFieldNames(props.fieldNames),
        ),
      [props.treeData, props.children, fieldNamesKey],
    );
    const [internalExpanded, setExpanded] = useState<Key[]>(() =>
      defaultExpandAll
        ? entities.list.map(({ key }) => key)
        : defaultExpandParent
          ? conductExpandParent(defaultExpandedKeys, entities)
          : defaultExpandedKeys,
    );
    const [internalSelected, setSelected] = useState<Key[]>(
      props.defaultSelectedKeys ?? [],
    );
    const expandedKeys = props.expandedKeys ?? internalExpanded;
    const selectedKeys = props.selectedKeys ?? internalSelected;
    const anchor = useRef<Key | undefined>(undefined);
    const selectionBeforeRange = useRef<Key[]>([]);
    const lastRequestedSelection = useRef<Key[]>([]);
    const treeRef = useRef<TreeInternalRef>(null);
    const mergedRef = useMemo(
      () => mergeRefs(treeRef as Ref<TreeRef>, ref),
      [ref],
    );
    const exists = (key: Key) => !!getEntity(entities, key);

    const onSelect: NonNullable<AnyProps['onSelect']> = (keys, info) => {
      const key = info.node.key;
      let selection = [key];
      if (
        props.multiple &&
        (info.nativeEvent?.ctrlKey || info.nativeEvent?.metaKey)
      ) {
        selection = keys.filter(exists);
        anchor.current = key;
        selectionBeforeRange.current = selection;
      } else if (props.multiple && info.nativeEvent?.shiftKey) {
        // Visible rows include parents expanded by defaultExpandParent or autoExpandParent.
        const visible = treeRef.current?.getVisibleNodes() ?? [];
        const start = visible.findIndex((node) => node.key === anchor.current);
        const end = visible.findIndex((node) => node.key === key);
        if (start < 0 || end < 0) {
          anchor.current = key;
          selectionBeforeRange.current = selection;
        } else {
          const lastRequest = lastRequestedSelection.current;
          if (
            props.selectedKeys !== undefined &&
            (selectedKeys.length !== lastRequest.length ||
              selectedKeys.some((key, index) => key !== lastRequest[index]))
          ) {
            selectionBeforeRange.current = selectedKeys;
          }
          const range = visible
            .slice(Math.min(start, end), Math.max(start, end) + 1)
            .filter(({ data }) => !data.disabled && data.selectable !== false)
            .map((node) => node.key);
          const existing = selectionBeforeRange.current.filter(exists);
          selection = [...new Set([...existing, ...range])];
        }
      } else {
        anchor.current = key;
        selectionBeforeRange.current = selection;
      }
      lastRequestedSelection.current = selection;
      if (props.selectedKeys === undefined) setSelected(selection);
      if (!props.onSelect) return;
      const selected = new Set(selection);
      props.onSelect([...selection], {
        ...info,
        selected: selected.has(key),
        selectedNodes: entities.list
          .filter((item) => selected.has(item.key))
          .map((item) => item.node),
      });
    };

    return (
      <TreeBase
        icon={(node) => (
          <TreeGlyph
            kind={
              node.isLeaf ? 'file' : node.expanded ? 'folder-open' : 'folder'
            }
          />
        )}
        blockNode
        showIcon
        expandAction="click"
        {...props}
        ref={mergedRef}
        defaultExpandParent={defaultExpandParent}
        expandedKeys={expandedKeys}
        selectedKeys={selectedKeys}
        onSelect={onSelect}
        onExpand={(keys, info) => {
          if (props.expandedKeys === undefined) setExpanded(keys);
          props.onExpand?.([...keys], info);
        }}
      />
    );
  },
);
DirectoryTreeBase.displayName = 'DirectoryTree';

function TreeNode<T extends BasicDataNode = DataNode>(
  _props: TreeNodeProps<T>,
): null {
  return null;
}

function useTree<T extends DataNode | BasicDataNode = DataNode>(
  treeData: T[],
  config: UseTreeConfig,
): TreeInstance<T> {
  const fieldNamesKey = JSON.stringify(config.fieldNames ?? {});
  // biome-ignore lint/correctness/useExhaustiveDependencies: field names compare by value.
  const entities = useMemo(
    () => buildEntities(treeData, fillFieldNames(config.fieldNames)),
    [treeData, fieldNamesKey],
  );
  const latest = useCommittedRef(entities);
  const getPath = useCallback(
    (key: Key) => {
      const path: TreeEntity<T>[] = [];
      let entity = getEntity(latest.current, key);
      while (entity) {
        path.unshift(entity);
        entity = entity.parent;
      }
      return path as ReturnType<TreeInstance<T>['getPath']>;
    },
    [latest],
  );
  return useMemo(() => ({ getPath }), [getPath]);
}

export const DirectoryTree = DirectoryTreeBase as <
  T extends BasicDataNode | DataNode = DataNode,
>(
  props: DirectoryTreeProps<T> & RefAttributes<TreeRef>,
) => ReactElement;
export const Tree = Object.assign(
  TreeBase as <T extends BasicDataNode | DataNode = DataNode>(
    props: TreeProps<T> & RefAttributes<TreeRef>,
  ) => ReactElement,
  { DirectoryTree, TreeNode, useTree },
);
