import type {
  CSSProperties,
  DragEvent,
  Key,
  MouseEvent,
  ReactNode,
  Ref,
} from 'react';

export type { Key };
export type SafeKey = Exclude<Key, bigint>;

export type IconType = ReactNode | ((props: TreeNodeProps) => ReactNode);

export interface BasicDataNode {
  checkable?: boolean;
  disabled?: boolean;
  disableCheckbox?: boolean;
  icon?: IconType;
  isLeaf?: boolean;
  selectable?: boolean;
  switcherIcon?: IconType;
  className?: string;
  style?: CSSProperties;
}

export type FieldDataNode<
  T,
  ChildFieldName extends string = 'children',
> = BasicDataNode &
  T &
  Partial<Record<ChildFieldName, FieldDataNode<T, ChildFieldName>[]>>;

export type DataNode = FieldDataNode<{
  key: Key;
  title?: ReactNode | ((data: DataNode) => ReactNode);
}>;

export type EventDataNode<TreeDataType> = {
  key: Key;
  expanded: boolean;
  selected: boolean;
  checked: boolean;
  loaded: boolean;
  loading: boolean;
  halfChecked: boolean;
  dragOver: boolean;
  dragOverGapTop: boolean;
  dragOverGapBottom: boolean;
  pos: string;
  active: boolean;
} & TreeDataType &
  BasicDataNode;

export interface TreeNodeProps<TreeDataType extends BasicDataNode = DataNode> {
  eventKey?: Key;
  prefixCls?: string;
  className?: string;
  style?: CSSProperties;
  id?: string;
  treeId?: string;
  expanded?: boolean;
  selected?: boolean;
  checked?: boolean;
  loaded?: boolean;
  loading?: boolean;
  halfChecked?: boolean;
  title?: ReactNode | ((data: TreeDataType) => ReactNode);
  dragOver?: boolean;
  dragOverGapTop?: boolean;
  dragOverGapBottom?: boolean;
  pos?: string;
  domRef?: Ref<HTMLDivElement>;
  data?: TreeDataType;
  isStart?: boolean[];
  isEnd?: boolean[];
  active?: boolean;
  isLeaf?: boolean;
  checkable?: boolean;
  selectable?: boolean;
  disabled?: boolean;
  disableCheckbox?: boolean;
  icon?: IconType;
  switcherIcon?: IconType;
  children?: ReactNode;
}

export interface FieldNames {
  title?: string;
  _title?: string[];
  key?: string;
  children?: string;
}

export interface DataEntity<TreeDataType extends BasicDataNode = DataNode> {
  key: Key;
  node: TreeDataType;
  nodes: TreeDataType[];
  index: number;
  pos: string;
  level: number;
  parent?: DataEntity<TreeDataType>;
  children?: DataEntity<TreeDataType>[];
}

export interface TreeInstance<
  TreeDataType extends DataNode | BasicDataNode = DataNode,
> {
  getPath: (key: Key) => DataEntity<TreeDataType>[];
}
export interface UseTreeConfig {
  fieldNames?: FieldNames;
}

export interface CheckInfo<TreeDataType extends BasicDataNode = DataNode> {
  event: 'check';
  node: EventDataNode<TreeDataType>;
  checked: boolean;
  nativeEvent: MouseEvent;
  checkedNodes: TreeDataType[];
  checkedNodesPositions?: { node: TreeDataType; pos: string }[];
  halfCheckedKeys?: Key[];
}
export interface SelectInfo<TreeDataType extends BasicDataNode = DataNode> {
  event: 'select';
  selected: boolean;
  node: EventDataNode<TreeDataType>;
  selectedNodes: TreeDataType[];
  nativeEvent: MouseEvent;
}
export interface ExpandInfo<TreeDataType extends BasicDataNode = DataNode> {
  node: EventDataNode<TreeDataType>;
  expanded: boolean;
  nativeEvent: MouseEvent;
}
export interface LoadInfo<TreeDataType extends BasicDataNode = DataNode> {
  event: 'load';
  node: EventDataNode<TreeDataType>;
}

export interface AllowDropOptions<
  TreeDataType extends BasicDataNode = DataNode,
> {
  dragNode: TreeDataType;
  dropNode: TreeDataType;
  dropPosition: -1 | 0 | 1;
}
export type AllowDrop<TreeDataType extends BasicDataNode = DataNode> = (
  options: AllowDropOptions<TreeDataType>,
) => boolean;
export type DraggableFn = (node: DataNode) => boolean;
export type DraggableConfig = {
  icon?: ReactNode | false;
  nodeDraggable?: DraggableFn;
};
export type ExpandAction = false | 'click' | 'doubleClick';

export interface DropIndicatorProps {
  dropPosition: -1 | 0 | 1;
  dropLevelOffset: number;
  indent: number;
  prefixCls: string;
  direction: 'ltr' | 'rtl';
}

export type NodeMouseEventParams<
  TreeDataType extends BasicDataNode = DataNode,
  T = HTMLSpanElement,
> = {
  event: MouseEvent<T>;
  node: EventDataNode<TreeDataType>;
};
export type NodeDragEventParams<
  TreeDataType extends BasicDataNode = DataNode,
  T = HTMLDivElement,
> = {
  event: DragEvent<T>;
  node: EventDataNode<TreeDataType>;
};
export type NodeMouseEventHandler<
  TreeDataType extends BasicDataNode = DataNode,
  T = HTMLSpanElement,
> = (e: MouseEvent<T>, node: EventDataNode<TreeDataType>) => void;

export type TreeScrollConfig =
  | { index: number; align?: 'top' | 'bottom' | 'auto'; offset?: number }
  | {
      key: Key;
      align?: 'top' | 'bottom' | 'auto';
      offset?: number;
      autoExpand?: boolean;
    };
export type ScrollTo = (scroll?: number | TreeScrollConfig | null) => void;
