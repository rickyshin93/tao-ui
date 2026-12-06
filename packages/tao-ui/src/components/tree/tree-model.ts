import { Children, isValidElement, type Key, type ReactNode } from 'react';

/** Pure tree helpers shared by Tree, TreeSelect and Cascader. */

export interface TreeFieldNames {
  title?: string;
  /** Title fallbacks tried in order (TreeSelect uses label, then title). */
  _title?: string[];
  key?: string;
  children?: string;
}

export interface TreeEntity<T = unknown> {
  key: Key;
  node: T;
  /** Path of data nodes from the root to this node. */
  nodes: T[];
  index: number;
  pos: string;
  level: number;
  parent?: TreeEntity<T>;
  children?: TreeEntity<T>[];
}

export interface TreeEntities<T = unknown> {
  /** Entities keyed by String(key); keys are compared like object keys. */
  map: Map<string, TreeEntity<T>>;
  roots: TreeEntity<T>[];
  /** All entities in depth-first order. */
  list: TreeEntity<T>[];
}

export interface FlatTreeNode<T = unknown> {
  key: Key;
  data: T;
  entity: TreeEntity<T>;
  level: number;
  pos: string;
  parent: FlatTreeNode<T> | null;
  isStart: boolean[];
  isEnd: boolean[];
}

type Record_ = Record<string, unknown>;

export function fillFieldNames(fieldNames?: TreeFieldNames) {
  const title = fieldNames?.title ?? 'title';
  return {
    title,
    _title: fieldNames?._title ?? [title],
    key: fieldNames?.key ?? 'key',
    children: fieldNames?.children ?? 'children',
  };
}
export type FilledFieldNames = ReturnType<typeof fillFieldNames>;

export function getNodeChildren<T>(node: T, fieldNames: FilledFieldNames) {
  const children = (node as Record_)[fieldNames.children];
  return Array.isArray(children) ? (children as T[]) : undefined;
}

export function getNodeTitle(node: unknown, fieldNames: FilledFieldNames) {
  for (const field of fieldNames._title) {
    const value = (node as Record_)[field];
    if (value !== undefined) return value;
  }
  return undefined;
}

export function buildEntities<T>(
  treeData: readonly T[] | undefined,
  fieldNames: FilledFieldNames,
  getKey?: (node: T, pos: string, parent?: TreeEntity<T>) => Key,
): TreeEntities<T> {
  const map = new Map<string, TreeEntity<T>>();
  const list: TreeEntity<T>[] = [];
  const walk = (
    nodes: readonly T[],
    parent: TreeEntity<T> | undefined,
  ): TreeEntity<T>[] =>
    nodes.map((node, index) => {
      const pos = parent ? `${parent.pos}-${index}` : `0-${index}`;
      const raw = (node as Record_)[fieldNames.key] as Key | undefined;
      const key = getKey ? getKey(node, pos, parent) : (raw ?? pos);
      const entity: TreeEntity<T> = {
        key,
        node,
        nodes: parent ? [...parent.nodes, node] : [node],
        index,
        pos,
        level: parent ? parent.level + 1 : 0,
        parent,
      };
      map.set(String(key), entity);
      list.push(entity);
      const children = getNodeChildren(node, fieldNames);
      if (children) entity.children = walk(children, entity);
      return entity;
    });
  const roots = walk(treeData ?? [], undefined);
  return { map, roots, list };
}

export function getEntity<T>(entities: TreeEntities<T>, key: Key) {
  return entities.map.get(String(key));
}

/** Keys normalized to existing entity keys, in input order and de-duplicated. */
export function existingKeys<T>(
  keys: readonly Key[],
  entities: TreeEntities<T>,
): Key[] {
  const result: Key[] = [];
  const seen = new Set<string>();
  for (const key of keys) {
    const entity = getEntity(entities, key);
    if (!entity || seen.has(String(entity.key))) continue;
    seen.add(String(entity.key));
    result.push(entity.key);
  }
  return result;
}

export function arrAdd(list: readonly Key[], key: Key): Key[] {
  return list.some((item) => String(item) === String(key))
    ? [...list]
    : [...list, key];
}
export function arrDel(list: readonly Key[], key: Key): Key[] {
  return list.filter((item) => String(item) !== String(key));
}
export function hasKey(list: readonly Key[], key: Key): boolean {
  return list.some((item) => String(item) === String(key));
}

/** Expanded keys plus every ancestor of each existing key. */
export function conductExpandParent<T>(
  keys: readonly Key[],
  entities: TreeEntities<T>,
): Key[] {
  const result = new Map<string, Key>();
  for (const key of keys) {
    let entity = getEntity(entities, key);
    if (!entity) {
      result.set(String(key), key);
      continue;
    }
    while (entity && !result.has(String(entity.key))) {
      result.set(String(entity.key), entity.key);
      entity = entity.parent;
    }
  }
  return [...result.values()];
}

/** Keys of every node that has children (used by defaultExpandAll). */
export function allParentKeys<T>(entities: TreeEntities<T>): Key[] {
  return entities.list
    .filter((entity) => entity.children?.length)
    .map((entity) => entity.key);
}

export function isCheckDisabled(node: unknown): boolean {
  const { disabled, disableCheckbox, checkable } = (node ?? {}) as Record_;
  return !!(disabled || disableCheckbox) || checkable === false;
}

export interface ConductResult {
  checkedKeys: Key[];
  halfCheckedKeys: Key[];
}

/**
 * Conducts checked state through the tree: `true` fills descendants and
 * ancestors of checked keys; `{ checked: false }` removes stale ones.
 * Nodes whose checkbox is disabled neither receive nor pass on state.
 */
export function conductCheck<T>(
  keyList: readonly Key[],
  checked: true | { checked: false; halfCheckedKeys: readonly Key[] },
  entities: TreeEntities<T>,
  getCheckDisabled: (node: T) => boolean = isCheckDisabled,
): ConductResult {
  const checkedKeys = new Map<string, Key>(
    existingKeys(keyList, entities).map((key) => [String(key), key]),
  );
  let halfKeys = new Map<string, Key>(
    checked === true
      ? []
      : existingKeys(checked.halfCheckedKeys, entities).map((key) => [
          String(key),
          key,
        ]),
  );
  const levels: TreeEntity<T>[][] = [];
  for (const entity of entities.list) {
    if (!levels[entity.level]) levels[entity.level] = [];
    levels[entity.level].push(entity);
  }
  const enabledChildren = (entity: TreeEntity<T>) =>
    (entity.children ?? []).filter((child) => !getCheckDisabled(child.node));

  // Top to bottom.
  for (const level of levels) {
    for (const entity of level ?? []) {
      if (getCheckDisabled(entity.node)) continue;
      const id = String(entity.key);
      if (checked === true) {
        if (!checkedKeys.has(id)) continue;
        for (const child of enabledChildren(entity))
          checkedKeys.set(String(child.key), child.key);
      } else if (!checkedKeys.has(id) && !halfKeys.has(id)) {
        for (const child of enabledChildren(entity))
          checkedKeys.delete(String(child.key));
      }
    }
  }

  // Bottom to top.
  halfKeys = new Map();
  const visited = new Set<string>();
  for (let index = levels.length - 1; index >= 0; index--) {
    for (const entity of levels[index] ?? []) {
      const parent = entity.parent;
      if (
        getCheckDisabled(entity.node) ||
        !parent ||
        visited.has(String(parent.key))
      )
        continue;
      visited.add(String(parent.key));
      if (getCheckDisabled(parent.node)) continue;
      let allChecked = true;
      let partialChecked = false;
      for (const child of enabledChildren(parent)) {
        const id = String(child.key);
        const isChecked = checkedKeys.has(id);
        if (!isChecked) allChecked = false;
        if (isChecked || halfKeys.has(id)) partialChecked = true;
      }
      if (checked === true) {
        if (allChecked) checkedKeys.set(String(parent.key), parent.key);
      } else if (!allChecked) {
        checkedKeys.delete(String(parent.key));
      }
      if (partialChecked) halfKeys.set(String(parent.key), parent.key);
    }
  }
  for (const id of checkedKeys.keys()) halfKeys.delete(id);
  return {
    checkedKeys: [...checkedKeys.values()],
    halfCheckedKeys: [...halfKeys.values()],
  };
}

/** Toggles one key in a conducted (non-strict) checked state. */
export function toggleConductedCheck<T>(
  current: readonly Key[],
  key: Key,
  checked: boolean,
  entities: TreeEntities<T>,
  getCheckDisabled?: (node: T) => boolean,
): ConductResult {
  const filled = conductCheck(
    [...current, key],
    true,
    entities,
    getCheckDisabled,
  );
  if (checked) return filled;
  return conductCheck(
    arrDel(filled.checkedKeys, key),
    { checked: false, halfCheckedKeys: filled.halfCheckedKeys },
    entities,
    getCheckDisabled,
  );
}

export type CheckedStrategy = 'SHOW_ALL' | 'SHOW_PARENT' | 'SHOW_CHILD';

/** Reduces conducted keys for display: whole branches or only leaves. */
export function formatStrategyKeys<T>(
  keys: readonly Key[],
  strategy: CheckedStrategy,
  entities: TreeEntities<T>,
  getCheckDisabled: (node: T) => boolean = isCheckDisabled,
): Key[] {
  const keySet = new Set(keys.map(String));
  if (strategy === 'SHOW_CHILD')
    return keys.filter((key) => {
      const children = getEntity(entities, key)?.children;
      if (!children?.length) return true;
      const has = (child: TreeEntity<T>) => keySet.has(String(child.key));
      return (
        !children.some(has) ||
        !children.every((child) => getCheckDisabled(child.node) || has(child))
      );
    });
  if (strategy === 'SHOW_PARENT')
    return keys.filter((key) => {
      const parent = getEntity(entities, key)?.parent;
      return !(
        parent &&
        !getCheckDisabled(parent.node) &&
        keySet.has(String(parent.key))
      );
    });
  return [...keys];
}

/** Visible rows for the expanded state (`true` expands everything). */
export function flattenTree<T>(
  entities: TreeEntities<T>,
  expandedKeys: readonly Key[] | true,
): FlatTreeNode<T>[] {
  const expanded =
    expandedKeys === true ? true : new Set(expandedKeys.map(String));
  const result: FlatTreeNode<T>[] = [];
  const walk = (
    list: TreeEntity<T>[],
    parent: FlatTreeNode<T> | null,
  ): void => {
    list.forEach((entity, index) => {
      const flat: FlatTreeNode<T> = {
        key: entity.key,
        data: entity.node,
        entity,
        level: entity.level,
        pos: entity.pos,
        parent,
        isStart: [...(parent?.isStart ?? []), index === 0],
        isEnd: [...(parent?.isEnd ?? []), index === list.length - 1],
      };
      result.push(flat);
      if (
        entity.children &&
        (expanded === true || expanded.has(String(entity.key)))
      )
        walk(entity.children, flat);
    });
  };
  walk(entities.roots, null);
  return result;
}

/** Keys of every descendant of `key`. */
export function getDescendantKeys<T>(
  entities: TreeEntities<T>,
  key: Key,
): Key[] {
  const result: Key[] = [];
  const walk = (entity?: TreeEntity<T>) => {
    for (const child of entity?.children ?? []) {
      result.push(child.key);
      walk(child);
    }
  };
  walk(getEntity(entities, key));
  return result;
}

/** Converts `<TreeNode>` JSX children to plain tree data. */
export function convertTreeToData(children: ReactNode): Record_[] {
  return Children.toArray(children).flatMap((child) => {
    if (!isValidElement<Record_>(child)) return [];
    const { children: nested, ...rest } = child.props;
    const data: Record_ = { ...rest, key: normalizeElementKey(child.key) };
    const converted = convertTreeToData(nested as ReactNode);
    if (converted.length) data.children = converted;
    return [data];
  });
}

/** Removes the `.$` prefix React adds to keys collected by Children.toArray. */
export function normalizeElementKey(key: Key | null): Key | null {
  return typeof key === 'string' && key.startsWith('.$') ? key.slice(2) : key;
}

/**
 * Keeps nodes matching `match` plus their ancestors; a matching node keeps
 * its whole subtree.
 */
export function filterTreeData<T>(
  treeData: readonly T[],
  match: (node: T) => boolean,
  childrenField: string,
): T[] {
  const walk = (nodes: readonly T[]): T[] =>
    nodes.flatMap((node) => {
      if (match(node)) return [node];
      const children = (node as Record_)[childrenField];
      if (!Array.isArray(children)) return [];
      const kept = walk(children as T[]);
      return kept.length ? [{ ...node, [childrenField]: kept } as T] : [];
    });
  return walk(treeData);
}
