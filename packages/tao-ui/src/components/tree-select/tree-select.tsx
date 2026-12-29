import {
  type CSSProperties,
  createElement,
  forwardRef,
  type Key,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefAttributes,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  type TaoStatus,
  useTaoDirection,
  useTaoInternalConfig,
} from '../../provider/tao-context';
import type { TaoSize } from '../../provider/tao-provider';
import { mergeRefs } from '../../utils/refs';
import { cx } from '../../utils/semantic';
import { ChevronDownIcon, CloseIcon } from '../select/select-icons';
import { Spinner } from '../spinner/spinner';
import {
  type TreeInternalRef,
  type TreeProps,
  type TreeRef,
  TreeView,
} from '../tree/tree';
import {
  buildEntities,
  type CheckedStrategy,
  conductCheck,
  convertTreeToData,
  formatStrategyKeys,
  getEntity,
  getNodeChildren,
  isCheckDisabled,
  type TreeEntity,
} from '../tree/tree-model';
import type { EventDataNode, ExpandAction, IconType } from '../tree/tree-types';
import {
  renderEngineNode,
  resolveSemantic,
  SelectEngine,
  type SelectEngineBaseProps,
  type SelectEngineDisplayValue,
  type SelectEnginePart,
  type SelectEngineRef,
  type SelectEngineSemantic,
  type SelectEngineVariant,
  selectAllowClear,
} from './select-engine';
import '../../theme/control.css';
import '../tree/tree.css';
import './select-engine.css';
import './tree-select.css';

type SafeKey = string | number;

export const SHOW_ALL = 'SHOW_ALL';
export const SHOW_PARENT = 'SHOW_PARENT';
export const SHOW_CHILD = 'SHOW_CHILD';

export interface TreeSelectDataNode extends Record<string, unknown> {
  key?: Key;
  value?: SafeKey;
  title?: ReactNode | ((data: TreeSelectDataNode) => ReactNode);
  label?: ReactNode;
  children?: TreeSelectDataNode[];
  disabled?: boolean;
  disableCheckbox?: boolean;
  checkable?: boolean;
  selectable?: boolean;
  isLeaf?: boolean;
  icon?: IconType;
  switcherIcon?: IconType;
  className?: string;
  style?: CSSProperties;
}
export interface TreeSelectLegacyDataNode extends TreeSelectDataNode {
  // biome-ignore lint/suspicious/noExplicitAny: legacy node props are untyped.
  props: any;
}
export interface TreeSelectFieldNames {
  value?: string;
  label?: string;
  children?: string;
}
export interface TreeSelectSimpleModeConfig {
  id?: SafeKey;
  pId?: SafeKey;
  rootPId?: SafeKey | null;
}
export interface TreeSelectLabeledValueType {
  key?: Key;
  value?: SafeKey;
  label?: ReactNode;
  halfChecked?: boolean;
}
export interface TreeSelectLegacyCheckedNode {
  pos: string;
  node: ReactElement;
  children?: TreeSelectLegacyCheckedNode[];
}
export interface TreeSelectChangeEventExtra {
  preValue: TreeSelectLabeledValueType[];
  triggerValue: SafeKey;
  selected?: boolean;
  checked?: boolean;
  triggerNode: ReactElement;
  allCheckedNodes: TreeSelectLegacyCheckedNode[];
}
export interface TreeSelectSearchConfig {
  searchValue?: string;
  onSearch?: (value: string) => void;
  autoClearSearchValue?: boolean;
  filterTreeNode?:
    | boolean
    | ((inputValue: string, treeNode: TreeSelectDataNode) => boolean);
  treeNodeFilterProp?: string;
}

export type TreeSelectRef = SelectEngineRef;
export type TreeSelectSemanticPart =
  | SelectEnginePart
  | 'popup.root'
  | 'popup.item'
  | 'popup.itemTitle'
  | 'popup.itemSwitcher';
export type TreeSelectSemanticType = {
  classNames?: SelectEngineSemantic<
    string,
    'item' | 'itemTitle' | 'itemSwitcher'
  >;
  styles?: SelectEngineSemantic<
    CSSProperties,
    'item' | 'itemTitle' | 'itemSwitcher'
  >;
};
export interface TreeSelectLabeledValue {
  key?: string;
  value: string | number;
  label: ReactNode;
}
export type TreeSelectValue =
  | string
  | number
  | (string | number)[]
  | TreeSelectLabeledValue
  | TreeSelectLabeledValue[];

export interface TreeSelectProps<
  ValueType = TreeSelectValue,
  OptionType extends TreeSelectDataNode = TreeSelectDataNode,
> extends SelectEngineBaseProps {
  /** @deprecated The native engine has no prefix class. */
  prefixCls?: string;
  children?: ReactNode;
  value?: ValueType;
  defaultValue?: ValueType;
  onChange?: (
    value: ValueType,
    labelList: ReactNode[],
    extra: TreeSelectChangeEventExtra,
  ) => void;
  showSearch?: boolean | TreeSelectSearchConfig;
  searchValue?: string;
  /** @deprecated Use searchValue. */
  inputValue?: string;
  onSearch?: (value: string) => void;
  autoClearSearchValue?: boolean;
  filterTreeNode?: TreeSelectSearchConfig['filterTreeNode'];
  treeNodeFilterProp?: string;
  onSelect?: (value: ValueType, option: OptionType) => void;
  onDeselect?: (value: ValueType, option: OptionType) => void;
  showCheckedStrategy?: CheckedStrategy;
  treeNodeLabelProp?: string;
  fieldNames?: TreeSelectFieldNames;
  multiple?: boolean;
  treeCheckable?: boolean | ReactNode;
  treeCheckStrictly?: boolean;
  labelInValue?: boolean;
  maxCount?: number;
  treeData?: OptionType[];
  treeDataSimpleMode?: boolean | TreeSelectSimpleModeConfig;
  loadData?: (dataNode: TreeSelectLegacyDataNode) => Promise<unknown>;
  treeLoadedKeys?: SafeKey[];
  onTreeLoad?: (loadedKeys: SafeKey[]) => void;
  treeDefaultExpandAll?: boolean;
  treeExpandedKeys?: SafeKey[];
  treeDefaultExpandedKeys?: SafeKey[];
  onTreeExpand?: (expandedKeys: SafeKey[]) => void;
  treeExpandAction?: ExpandAction;
  virtual?: boolean;
  listHeight?: number;
  listItemHeight?: number;
  listItemScrollOffset?: number;
  treeTitleRender?: (node: OptionType) => ReactNode;
  treeIcon?: IconType;
  switcherIcon?: IconType;
  size?: TaoSize | 'middle';
  status?: TaoStatus;
  variant?: SelectEngineVariant;
  rootClassName?: string;
  bordered?: boolean;
  showArrow?: boolean;
  treeLine?: TreeProps['showLine'];
  classNames?:
    | TreeSelectSemanticType['classNames']
    | ((info: {
        props: TreeSelectProps<ValueType, OptionType>;
      }) => TreeSelectSemanticType['classNames']);
  styles?:
    | TreeSelectSemanticType['styles']
    | ((info: {
        props: TreeSelectProps<ValueType, OptionType>;
      }) => TreeSelectSemanticType['styles']);
  dropdownClassName?: string;
  dropdownStyle?: CSSProperties;
  dropdownRender?: (menu: ReactElement) => ReactNode;
  popupRender?: (menu: ReactElement) => ReactNode;
  dropdownMatchSelectWidth?: boolean | number;
  onDropdownVisibleChange?: (visible: boolean) => void;
  onOpenChange?: (open: boolean) => void;
}

type Node = TreeSelectDataNode;
type Labeled = TreeSelectLabeledValueType;

function TreeNode(_props: TreeSelectDataNode): null {
  return null;
}

function isRawValue(value: unknown): value is SafeKey {
  return typeof value !== 'object' || value === null;
}
function toLabeledValues(draft: unknown): Labeled[] {
  if (draft === undefined || draft === null) return [];
  const list = Array.isArray(draft) ? draft : [draft];
  return list.map((item) =>
    isRawValue(item) ? { value: item } : (item as Labeled),
  );
}
function buildSimpleTree(
  nodes: readonly Node[],
  config: TreeSelectSimpleModeConfig,
): Node[] {
  const { id = 'id', pId = 'pId', rootPId = null } = config;
  const map = new Map<unknown, Node>();
  const roots: Node[] = [];
  for (const node of nodes) {
    map.set(node[id], { ...node, key: node.key || (node[id] as Key) });
  }
  for (const node of map.values()) {
    const parent = map.get(node[pId]);
    if (parent) {
      parent.children = [...(parent.children ?? []), node];
    } else if (node[pId] === rootPId || rootPId === null) {
      roots.push(node);
    }
  }
  return roots;
}

function legacyNode(node?: Node) {
  return (
    node && Object.defineProperty({ ...node }, 'props', { get: () => node })
  );
}

function InternalTreeSelect<
  ValueType = TreeSelectValue,
  OptionType extends TreeSelectDataNode = TreeSelectDataNode,
>(props: TreeSelectProps<ValueType, OptionType>, ref: Ref<TreeSelectRef>) {
  const config = useTaoInternalConfig();
  const {
    size: sizeProp = config.size,
    disabled = config.disabled,
    variant = props.bordered === false ? 'borderless' : config.variant,
    status,
    className,
    rootClassName,
    style,
    classNames,
    styles,
    treeCheckable,
    treeCheckStrictly,
    multiple,
    labelInValue,
    treeLine,
    treeIcon = false,
    switcherIcon,
    suffix,
    suffixIcon,
    showArrow = true,
    allowClear,
    clearIcon,
    removeIcon = <CloseIcon small />,
    popupClassName,
    dropdownClassName,
    popupStyle,
    dropdownStyle,
    popupRender,
    dropdownRender,
    popupMatchSelectWidth = true,
    dropdownMatchSelectWidth,
    onOpenChange,
    onDropdownVisibleChange,
    onPopupVisibleChange,
    listHeight = 256,
    listItemHeight = 28,
    listItemScrollOffset = 0,
    virtual,
    notFoundContent = config.locale.noResults,
    maxCount,
    loadData,
    treeLoadedKeys,
    onTreeLoad,
    treeDefaultExpandAll,
    treeExpandedKeys,
    treeDefaultExpandedKeys,
    onTreeExpand,
    treeExpandAction,
    treeTitleRender,
    treeNodeLabelProp,
    treeDataSimpleMode,
    showCheckedStrategy,
    onChange,
    onSelect,
    onDeselect,
    onClear,
    loading,
  } = props;
  const size = sizeProp === 'middle' ? 'medium' : sizeProp;
  const resolvedProps = { ...props, size, disabled, variant };
  const classes = resolveSemantic(classNames, resolvedProps);
  const semanticStyles = resolveSemantic(styles, resolvedProps);
  const renderPopup = popupRender ?? dropdownRender;
  const [direction, directionRef] = useTaoDirection(props.direction);
  const popupId = `${useId()}-tree`;
  const treeRef = useRef<TreeInternalRef>(null);

  const conduction = !!treeCheckable && !treeCheckStrictly;
  const checkable = !!treeCheckable || !!treeCheckStrictly;
  const mergedLabelInValue = !!treeCheckStrictly || !!labelInValue;
  const isMultiple = checkable || !!multiple;
  const strategy: CheckedStrategy = !treeCheckable
    ? SHOW_ALL
    : (showCheckedStrategy ?? SHOW_CHILD);

  // ---- search config ----
  const searchConfig: TreeSelectSearchConfig = {
    searchValue: props.searchValue ?? props.inputValue,
    onSearch: props.onSearch,
    autoClearSearchValue: props.autoClearSearchValue,
    filterTreeNode: props.filterTreeNode,
    treeNodeFilterProp: props.treeNodeFilterProp,
    ...(typeof props.showSearch === 'object' ? props.showSearch : {}),
  };
  const showSearch =
    props.showSearch === undefined ? isMultiple : props.showSearch !== false;
  const {
    onSearch,
    autoClearSearchValue = true,
    filterTreeNode,
    treeNodeFilterProp = props.fieldNames?.value ?? 'value',
  } = searchConfig;
  const [innerSearch, setInnerSearch] = useState('');
  const searchValue = showSearch
    ? (searchConfig.searchValue ?? innerSearch)
    : '';

  // ---- data ----
  const valueField = props.fieldNames?.value ?? 'value';
  const labelField = props.fieldNames?.label;
  const childrenField = props.fieldNames?.children ?? 'children';
  const treeFieldNames = useMemo(
    () => ({
      key: valueField,
      title: labelField ?? 'title',
      _title: labelField ? [labelField] : ['title', 'label'],
      children: childrenField,
    }),
    [valueField, labelField, childrenField],
  );
  const treeData = useMemo((): Node[] => {
    if (props.treeData) {
      if (!treeDataSimpleMode) return props.treeData;
      return buildSimpleTree(props.treeData, {
        id: 'id',
        pId: 'pId',
        rootPId: null,
        ...(typeof treeDataSimpleMode === 'object' ? treeDataSimpleMode : {}),
      });
    }
    return convertTreeToData(props.children).map(
      function withValue(node): Node {
        const children = node.children as Node[] | undefined;
        return {
          ...node,
          value: (node.value ?? node.key) as SafeKey,
          ...(children ? { children: children.map(withValue) } : {}),
        };
      },
    );
  }, [props.treeData, props.children, treeDataSimpleMode]);
  const fill = useMemo(
    () => ({
      title: treeFieldNames.title,
      _title: treeFieldNames._title,
      key: valueField,
      children: childrenField,
    }),
    [treeFieldNames, valueField, childrenField],
  );
  const entities = useMemo(
    () => buildEntities(treeData, fill),
    [treeData, fill],
  );
  const entityOf = useCallback(
    (value: unknown) => getEntity(entities, value as Key),
    [entities],
  );
  const nodeValue = useCallback(
    (entity: TreeEntity<Node>) =>
      (entity.node[valueField] as SafeKey | undefined) ??
      (entity.key as SafeKey),
    [valueField],
  );

  const getLabel = useCallback(
    (node: Node): ReactNode => {
      const fields = treeNodeLabelProp
        ? [treeNodeLabelProp]
        : treeFieldNames._title;
      for (const field of fields) {
        const label = node[field];
        if (label !== undefined)
          return typeof label === 'function'
            ? label(node)
            : (label as ReactNode);
      }
      return undefined;
    },
    [treeNodeLabelProp, treeFieldNames._title],
  );

  // ---- value ----
  const isControlled = 'value' in props;
  const [innerValue, setInnerValue] = useState<Labeled[]>(() =>
    toLabeledValues(props.defaultValue),
  );
  const mixedValues = useMemo(
    () => (isControlled ? toLabeledValues(props.value) : innerValue),
    [isControlled, props.value, innerValue],
  );
  const { fullValues, halfValues, rawValues } = useMemo(() => {
    const full: Labeled[] = [];
    const half: Labeled[] = [];
    const raw: SafeKey[] = [];
    for (const item of mixedValues) {
      if (item.halfChecked) half.push(item);
      else {
        full.push(item);
        raw.push(item.value as SafeKey);
      }
    }
    return { fullValues: full, halfValues: half, rawValues: raw };
  }, [mixedValues]);

  const [checkedValues, halfCheckedValues] = useMemo(() => {
    const half = halfValues.map((item) => item.value as SafeKey);
    if (!conduction) return [rawValues, half];
    const missing = rawValues.filter((value) => !entityOf(value));
    const result = conductCheck(rawValues, true, entities);
    return [
      [...new Set([...missing, ...(result.checkedKeys as SafeKey[])])],
      result.halfCheckedKeys as SafeKey[],
    ];
  }, [rawValues, halfValues, conduction, entityOf, entities]);
  const checkedValueSet = useMemo(
    () => new Set(checkedValues.map(String)),
    [checkedValues],
  );
  const checkedKeysProp = useMemo(
    () => ({ checked: checkedValues, halfChecked: halfCheckedValues }),
    [checkedValues, halfCheckedValues],
  );

  const selectionLabels = useMemo(
    () =>
      mergedLabelInValue
        ? new Map(fullValues.map((item) => [item.value, item.label]))
        : undefined,
    [mergedLabelInValue, fullValues],
  );
  const mixedLabelMap = useMemo(() => {
    const map = new Map<SafeKey | undefined, ReactNode>();
    for (const item of mixedValues) {
      if (!map.has(item.value)) map.set(item.value, item.label);
    }
    return map;
  }, [mixedValues]);
  const toDisplay = useCallback(
    (draft: Labeled[]): Labeled[] =>
      draft.map((item) => {
        let label = item.label ?? selectionLabels?.get(item.value);
        const entity = entityOf(item.value);
        if (entity) {
          label = treeTitleRender
            ? treeTitleRender(entity.node as OptionType)
            : (label ?? getLabel(entity.node));
        } else if (label === undefined) {
          label = mixedLabelMap.get(item.value);
        }
        return {
          label,
          value: item.value,
          halfChecked: item.halfChecked,
        };
      }),
    [selectionLabels, entityOf, treeTitleRender, getLabel, mixedLabelMap],
  );

  const isLocked = useCallback(
    (value: SafeKey) => {
      const node = entityOf(value)?.node;
      return checkable ? isCheckDisabled(node) : !!node?.disabled;
    },
    [checkable, entityOf],
  );
  const displayValues = useMemo((): SelectEngineDisplayValue[] => {
    const keys = formatStrategyKeys(checkedValues, strategy, entities);
    const values = keys.map((key) => {
      const entity = entityOf(key);
      return entity ? nodeValue(entity) : (key as SafeKey);
    });
    const display = toDisplay(values.map((value) => ({ value })));
    if (
      !isMultiple &&
      display[0] &&
      display[0].value == null &&
      display[0].label == null
    )
      return [];
    return display.map((item) => ({
      key: item.value as SafeKey,
      value: item.value as SafeKey,
      label: item.label ?? item.value,
      disabled: isLocked(item.value as SafeKey),
    }));
  }, [
    checkedValues,
    strategy,
    entities,
    entityOf,
    nodeValue,
    toDisplay,
    isMultiple,
    isLocked,
  ]);

  const mergedMaxCount =
    isMultiple &&
    (strategy === SHOW_CHILD || treeCheckStrictly || !treeCheckable)
      ? maxCount
      : undefined;

  // ---- open ----
  const openControlled = props.open !== undefined;
  const [innerOpen, setInnerOpen] = useState(!!props.defaultOpen);
  if (disabled && innerOpen) setInnerOpen(false);
  const requestedOpen = openControlled ? !!props.open : innerOpen;
  const open = requestedOpen && !disabled;
  const [previousOpen, setPreviousOpen] = useState(open);
  if (previousOpen !== open) {
    setPreviousOpen(open);
    if (!open) setInnerSearch('');
  }
  const onOpenRequest =
    onOpenChange ?? onDropdownVisibleChange ?? onPopupVisibleChange;
  const setSearch = (next: string, notify: boolean) => {
    if (searchConfig.searchValue === undefined) setInnerSearch(next);
    if (notify && next !== searchValue) onSearch?.(next);
  };
  const setOpen = (next: boolean) => {
    if (disabled || next === requestedOpen) return;
    if (!openControlled) setInnerOpen(next);
    onOpenRequest?.(next);
  };

  // ---- changes ----
  const triggerChange = (
    nextRaw: SafeKey[],
    extra: { selected?: boolean; triggerValue?: SafeKey },
  ) => {
    const formatted = formatStrategyKeys(nextRaw, strategy, entities);
    if (
      extra.selected &&
      mergedMaxCount != null &&
      formatted.length > mergedMaxCount
    )
      return false;
    const remainingHalf = treeCheckStrictly
      ? (() => {
          const nextRawSet = new Set(nextRaw);
          return halfValues.filter((item) => !nextRawSet.has(item.value!));
        })()
      : [];
    if (!isControlled) {
      setInnerValue([
        ...toDisplay(nextRaw.map((value) => ({ value }))),
        ...remainingHalf,
      ]);
    }
    if (autoClearSearchValue) setSearch('', false);
    if (!onChange) return true;
    let eventValues: SafeKey[] = nextRaw;
    if (conduction)
      eventValues = formatted.map((key) => {
        const entity = entityOf(key);
        return entity ? nodeValue(entity) : (key as SafeKey);
      });
    const returnLabeled = toDisplay([
      ...eventValues.map((value) => ({ value })),
      ...remainingHalf,
    ]);
    const triggerEntity =
      extra.triggerValue === undefined
        ? undefined
        : entityOf(extra.triggerValue);
    const additional = {
      preValue: fullValues.map((item) => ({ ...item })),
      triggerValue: extra.triggerValue as SafeKey,
      ...(checkable
        ? { checked: extra.selected }
        : { selected: extra.selected }),
    } as TreeSelectChangeEventExtra;
    Object.defineProperties(additional, {
      triggerNode: {
        get: () =>
          triggerEntity
            ? createElement(TreeNode, triggerEntity.node)
            : undefined,
      },
      allCheckedNodes: {
        get: () =>
          nextRaw.flatMap((value) => {
            const entity = entityOf(value);
            return entity
              ? [
                  {
                    pos: entity.pos,
                    node: createElement(TreeNode, entity.node),
                  },
                ]
              : [];
          }),
      },
    });
    const returnValues = mergedLabelInValue
      ? returnLabeled.map(({ label, value, halfChecked }) =>
          halfChecked ? { label, value, halfChecked } : { label, value },
        )
      : returnLabeled.map((item) => item.value);
    onChange(
      (isMultiple ? returnValues : returnValues[0]) as ValueType,
      mergedLabelInValue
        ? (null as unknown as ReactNode[])
        : returnLabeled.map((item) => item.label),
      additional,
    );
    return true;
  };

  const selectOption = (key: Key, selected: boolean) => {
    const entity = entityOf(key);
    const value = entity ? nodeValue(entity) : (key as SafeKey);
    if (!isMultiple) {
      triggerChange([value], { selected: true, triggerValue: value });
    } else {
      let nextRaw = selected
        ? [...rawValues, value]
        : checkedValues.filter((item) => item !== value);
      if (conduction) {
        const missing = nextRaw.filter((item) => !entityOf(item));
        const existing = nextRaw.filter((item) => entityOf(item));
        const { checkedKeys } = selected
          ? conductCheck(existing, true, entities)
          : conductCheck(
              existing,
              { checked: false, halfCheckedKeys: halfCheckedValues },
              entities,
            );
        nextRaw = [
          ...missing,
          ...checkedKeys.map((item) => {
            const found = entityOf(item);
            return found ? nodeValue(found) : (item as SafeKey);
          }),
        ];
      }
      if (!triggerChange(nextRaw, { selected, triggerValue: value })) return;
    }
    if (selected || !isMultiple)
      onSelect?.(value as ValueType, legacyNode(entity?.node) as OptionType);
    else
      onDeselect?.(value as ValueType, legacyNode(entity?.node) as OptionType);
  };

  const pickNode = (node: Node | EventDataNode<Node>) => {
    const entity = entityOf((node as { key?: Key }).key ?? node[valueField]);
    if (!entity) return;
    if (checkable && isCheckDisabled(entity.node)) return;
    selectOption(entity.key, !checkedValueSet.has(String(entity.key)));
    if (!isMultiple) setOpen(false);
  };

  // ---- popup tree ----
  const lowerSearch = searchValue.toLowerCase();
  const matchesSearch = useCallback(
    (node: Node) =>
      typeof filterTreeNode === 'function'
        ? filterTreeNode(searchValue, legacyNode(node) as Node)
        : String(node[treeNodeFilterProp]).toLowerCase().includes(lowerSearch),
    [filterTreeNode, searchValue, lowerSearch, treeNodeFilterProp],
  );
  const filteredTreeData = useMemo(() => {
    if (!searchValue || filterTreeNode === false) return treeData;
    const walk = (nodes: readonly Node[], keepAll: boolean): Node[] =>
      nodes.flatMap((node) => {
        const isMatch = keepAll || matchesSearch(node);
        const children = walk(getNodeChildren(node, fill) ?? [], isMatch);
        return isMatch || children.length
          ? [{ ...node, isLeaf: undefined, [childrenField]: children }]
          : [];
      });
    return walk(treeData, false);
  }, [
    treeData,
    searchValue,
    filterTreeNode,
    matchesSearch,
    childrenField,
    fill,
  ]);

  const [expandedKeys, setExpandedKeys] = useState<Key[] | undefined>(
    treeDefaultExpandedKeys,
  );
  const [searchExpandedKeys, setSearchExpandedKeys] = useState<Key[]>([]);
  useEffect(() => {
    if (searchValue)
      setSearchExpandedKeys(entities.list.map((entity) => entity.key));
  }, [searchValue, entities]);
  const mergedExpandedKeys = treeExpandedKeys
    ? [...treeExpandedKeys]
    : searchValue
      ? searchExpandedKeys
      : expandedKeys;

  const highlight = (node: EventDataNode<Node>) =>
    !!lowerSearch &&
    String(node[treeNodeFilterProp]).toLowerCase().includes(lowerSearch);

  const firstMatching = (nodes: readonly Node[]): Node | null => {
    for (const node of nodes) {
      if (
        !node.disabled &&
        node.selectable !== false &&
        (!searchValue || filterTreeNode === false || matchesSearch(node))
      )
        return node;
      const children = getNodeChildren(node, fill);
      if (children) {
        const found = firstMatching(children);
        if (found) return found;
      }
    }
    return null;
  };
  const [navigation, setNavigation] = useState<{
    key: Key | null;
    query: string;
  }>();
  const activeKey = navigation?.key ?? null;
  const activeVisible = () =>
    activeKey !== null &&
    !!treeRef.current
      ?.getVisibleNodes()
      .some((row) => String(row.key) === String(activeKey));
  // biome-ignore lint/correctness/useExhaustiveDependencies: initialize once per query when its results arrive, preserving keyboard navigation.
  useEffect(() => {
    if (!open) {
      setNavigation(undefined);
      return;
    }
    if (navigation?.query === searchValue) {
      // A replacement row must not receive Enter intended for a vanished match.
      if (activeKey !== null && !activeVisible()) {
        setNavigation({ key: null, query: searchValue });
      }
      return;
    }
    const first = firstMatching(filteredTreeData);
    const key =
      !isMultiple &&
      !searchValue &&
      checkedValues.length &&
      entityOf(checkedValues[0])
        ? checkedValues[0]
        : (first?.[valueField] as Key | undefined);
    setNavigation(key == null ? undefined : { key, query: searchValue });
  }, [open, searchValue, filteredTreeData]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll only when opening.
  useEffect(() => {
    if (open && !isMultiple && checkedValues.length)
      treeRef.current?.scrollTo({ key: checkedValues[0] });
  }, [open]);

  const leftMaxCount =
    mergedMaxCount === undefined ? null : mergedMaxCount - displayValues.length;
  const leafCountOnly = strategy === SHOW_CHILD && conduction;
  const remainingLeaves = new Map<Key, number>();
  const countNewLeaves = (entity: TreeEntity<Node>): number => {
    if (isCheckDisabled(entity.node) || checkedValueSet.has(String(entity.key)))
      return 0;
    const cached = remainingLeaves.get(entity.key);
    if (cached !== undefined) return cached;
    const children = entity.children?.filter(
      (child) => !isCheckDisabled(child.node),
    );
    const count = children?.length
      ? children.reduce((sum, child) => sum + countNewLeaves(child), 0)
      : 1;
    remainingLeaves.set(entity.key, count);
    return count;
  };
  const isNodeDisabled = (node: Node) => {
    const value = node[valueField] as SafeKey;
    if (leftMaxCount === null || checkedValueSet.has(String(value)))
      return false;
    if (leftMaxCount <= 0) return true;
    if (leafCountOnly) {
      const entity = entityOf(value);
      return !!entity && countNewLeaves(entity) > leftMaxCount;
    }
    return false;
  };

  const leafIcon = typeof treeLine === 'object' && treeLine.showLeafIcon;
  const renderSwitcher: NonNullable<
    NonNullable<Parameters<typeof TreeView>[0]['internals']>['renderSwitcher']
  > = (node) => {
    const custom =
      typeof switcherIcon === 'function' ? switcherIcon(node) : switcherIcon;
    return (
      <span
        data-tao-tree-select-switcher=""
        data-tao-tree-switcher=""
        data-tao-custom=""
        data-tao-expanded={node.expanded || undefined}
        data-tao-leaf={node.isLeaf || undefined}
      >
        {node.loading ? (
          <Spinner size="small" />
        ) : custom !== undefined ? (
          custom
        ) : node.isLeaf ? (
          typeof leafIcon === 'function' ? (
            leafIcon(node)
          ) : leafIcon === true ? (
            <span>·</span>
          ) : (
            leafIcon || null
          )
        ) : (
          <ChevronDownIcon />
        )}
      </span>
    );
  };

  const loadNode = loadData
    ? (node: EventDataNode<Node>) =>
        loadData(node as unknown as TreeSelectLegacyDataNode)
    : undefined;

  const tree = !open ? null : filteredTreeData.length === 0 ? (
      <div id={popupId} role="listbox" data-tao-select-engine-empty="">
        {notFoundContent}
      </div>
    ) : (
      <TreeView
        ref={treeRef as Ref<TreeRef>}
        internals={{
          itemIdPrefix: popupId,
          renderSwitcher,
          isNodeDisabled,
          rootAttributes: {
            'data-tao-tree-select-tree': '',
            'data-tao-external-focus': '',
          },
        }}
        aria-label={props['aria-label']}
        classNames={{
          item: classes?.popup?.item,
          itemTitle: classes?.popup?.itemTitle,
          itemSwitcher: classes?.popup?.itemSwitcher,
        }}
        styles={{
          item: semanticStyles?.popup?.item,
          itemTitle: semanticStyles?.popup?.itemTitle,
          itemSwitcher: semanticStyles?.popup?.itemSwitcher,
        }}
        focusable={false}
        disabled={disabled}
        treeData={filteredTreeData}
        fieldNames={fill}
        height={listHeight}
        itemHeight={listItemHeight}
        itemScrollOffset={listItemScrollOffset}
        virtual={virtual !== false && popupMatchSelectWidth !== false}
        multiple={isMultiple}
        icon={treeIcon || undefined}
        showIcon={!!treeIcon}
        showLine={treeLine}
        blockNode
        loadData={searchValue ? undefined : loadNode}
        loadedKeys={treeLoadedKeys}
        onLoad={
          onTreeLoad ? (keys) => onTreeLoad(keys as SafeKey[]) : undefined
        }
        activeKey={activeKey}
        onActiveChange={(key) =>
          setNavigation({ key: key ?? null, query: searchValue })
        }
        checkable={checkable}
        checkStrictly
        checkedKeys={checkedKeysProp}
        selectedKeys={!checkable ? checkedValues : []}
        defaultExpandAll={treeDefaultExpandAll}
        expandedKeys={mergedExpandedKeys}
        titleRender={treeTitleRender as ((node: Node) => ReactNode) | undefined}
        onSelect={(_, info) => pickNode(info.node)}
        onCheck={(_, info) => pickNode(info.node)}
        onExpand={(keys) => {
          setExpandedKeys(keys);
          setSearchExpandedKeys(keys);
          onTreeExpand?.(keys as SafeKey[]);
        }}
        filterTreeNode={highlight}
        expandAction={treeExpandAction}
        onScroll={props.onPopupScroll}
        direction={direction}
      />
    );

  const mergedRef = useMemo(
    () =>
      mergeRefs<TreeSelectRef>(ref, (node) =>
        directionRef(node?.nativeElement ?? null),
      ),
    [ref, directionRef],
  );

  return (
    <SelectEngine
      ref={mergedRef}
      base={{
        ...props,
        className: cx(className, rootClassName),
        style,
        popupClassName: cx(popupClassName ?? dropdownClassName, rootClassName),
        popupStyle: { ...dropdownStyle, ...popupStyle },
        popupMatchSelectWidth:
          dropdownMatchSelectWidth ?? popupMatchSelectWidth,
        removeIcon,
      }}
      rootAttributes={{ 'data-tao-tree-select': '' }}
      size={size}
      variant={variant}
      status={status}
      disabled={disabled}
      direction={direction}
      classNames={classes}
      styles={semanticStyles}
      mode={isMultiple ? 'multiple' : 'single'}
      values={displayValues}
      showSearch={showSearch}
      searchValue={searchValue}
      onSearchChange={(next, composing) => {
        if (searchConfig.searchValue === undefined) setInnerSearch(next);
        if (!composing) onSearch?.(next);
      }}
      open={open}
      onOpenChange={setOpen}
      onNavigate={(event) => {
        if (
          event.key === 'ArrowUp' ||
          event.key === 'ArrowDown' ||
          (!searchValue &&
            (event.key === 'ArrowLeft' || event.key === 'ArrowRight'))
        ) {
          treeRef.current?.onKeyDown(event);
          return;
        }
        if (event.key !== 'Enter') return;
        event.preventDefault();
        const entity = activeKey === null ? undefined : entityOf(activeKey);
        if (!entity || !activeVisible()) return;
        const node = entity.node;
        if (
          node.selectable === false ||
          node.disabled ||
          isNodeDisabled(node) ||
          (checkable && isCheckDisabled(node))
        )
          return;
        selectOption(entity.key, !checkedValueSet.has(String(entity.key)));
        if (!isMultiple) setOpen(false);
      }}
      activeDescendantId={
        activeKey === null
          ? undefined
          : `${popupId}-${encodeURIComponent(String(activeKey))}`
      }
      popupId={popupId}
      popupRole="tree"
      onRemove={(item) => selectOption(item.value, false)}
      clear={selectAllowClear(allowClear, clearIcon)}
      onFormReset={() => {
        if (!isControlled) setInnerValue(toLabeledValues(props.defaultValue));
        setInnerSearch('');
        setInnerOpen(false);
      }}
      onClear={() => {
        onClear?.();
        const remaining = isMultiple ? rawValues.filter(isLocked) : [];
        if (remaining.length !== rawValues.length) triggerChange(remaining, {});
        if (searchValue) setSearch('', true);
      }}
      suffix={
        loading ? (
          <Spinner size="small" />
        ) : suffix !== undefined ? (
          renderEngineNode(suffix)
        ) : suffixIcon !== undefined ? (
          renderEngineNode(suffixIcon)
        ) : showArrow ? (
          <ChevronDownIcon />
        ) : null
      }
      popup={
        tree ? (
          <div data-tao-tree-select-popup="">
            {renderPopup ? renderPopup(tree) : tree}
          </div>
        ) : null
      }
      popupAttributes={{ 'data-tao-tree-select-dropdown': '' }}
      scrollTo={(arg) => treeRef.current?.scrollTo(arg as never)}
    />
  );
}

const TreeSelectComponent = forwardRef(InternalTreeSelect) as <
  ValueType = TreeSelectValue,
  OptionType extends TreeSelectDataNode = TreeSelectDataNode,
>(
  props: TreeSelectProps<ValueType, OptionType> & RefAttributes<TreeSelectRef>,
) => ReactElement;
export const TreeSelect = Object.assign(TreeSelectComponent, {
  TreeNode,
  SHOW_ALL,
  SHOW_CHILD,
  SHOW_PARENT,
} as const);
