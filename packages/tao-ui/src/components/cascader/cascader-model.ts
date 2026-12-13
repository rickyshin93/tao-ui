import { cloneElement, isValidElement, type ReactNode } from 'react';
import {
  buildEntities,
  conductCheck,
  type TreeEntities,
} from '../tree/tree-model';

/** Pure Cascader helpers: path keys, conduction and path search. */

export type SingleValueType = (string | number)[];
export type ShowCheckedStrategy = 'SHOW_PARENT' | 'SHOW_CHILD';
type Option = Record<string, unknown>;

export interface FilledCascaderFieldNames {
  label: string;
  value: string;
  children: string;
}

export const SHOW_PARENT = 'SHOW_PARENT';
export const SHOW_CHILD = 'SHOW_CHILD';
/** Marks a search result with the original option path. */
export const SEARCH_PATH = Symbol('cascaderSearchPath');

export function fillCascaderFieldNames(fieldNames?: {
  label?: PropertyKey;
  value?: PropertyKey;
  children?: PropertyKey;
}): FilledCascaderFieldNames {
  return {
    label: String(fieldNames?.label ?? 'label'),
    value: String(fieldNames?.value ?? 'value'),
    children: String(fieldNames?.children ?? 'children'),
  };
}

export function toPathKey(path: readonly unknown[]) {
  return JSON.stringify(path);
}

export function isLeafOption(option: Option, fields: FilledCascaderFieldNames) {
  return (
    (option.isLeaf as boolean | undefined) ??
    !(option[fields.children] as unknown[] | undefined)?.length
  );
}

/** Normalizes single (`[a, b]`) and multiple (`[[a, b]]`) values to paths. */
export function toRawPaths(value: unknown): SingleValueType[] {
  if (!value || !Array.isArray(value)) return [];
  if (Array.isArray(value[0])) return value as SingleValueType[];
  return value.length === 0 ? [] : [value as SingleValueType];
}

export function toPathOptions(
  path: readonly unknown[],
  options: readonly Option[],
  fields: FilledCascaderFieldNames,
) {
  let list: readonly Option[] | undefined = options;
  return path.map((cell) => {
    const option = list?.find((item) => item[fields.value] === cell);
    list = option?.[fields.children] as Option[] | undefined;
    return {
      value: (option?.[fields.value] ?? cell) as string | number,
      option,
    };
  });
}

export function buildPathEntities(
  options: readonly Option[],
  fields: FilledCascaderFieldNames,
) {
  return buildEntities(
    options,
    {
      title: fields.label,
      _title: [fields.label],
      key: fields.value,
      children: fields.children,
    },
    (node, _pos, parent) =>
      toPathKey(
        [...(parent?.nodes ?? []), node].map((item) => item[fields.value]),
      ),
  );
}

function pathOf(
  entities: TreeEntities<Option>,
  key: string,
  fields: FilledCascaderFieldNames,
) {
  return (entities.map.get(key)?.nodes ?? []).map(
    (node) => node[fields.value] as string | number,
  );
}

/** rc-cascader roll-up: disabled nodes are always kept. */
export function formatCascaderStrategy(
  keys: readonly string[],
  entities: TreeEntities<Option>,
  strategy: ShowCheckedStrategy,
) {
  const set = new Set(keys);
  return keys.filter((key) => {
    const entity = entities.map.get(key);
    if (entity && (entity.node as Option).disabled) return true;
    if (strategy === SHOW_CHILD)
      return !entity?.children?.some((child) => set.has(String(child.key)));
    const parent = entity?.parent;
    return !(
      parent &&
      !(parent.node as Option).disabled &&
      set.has(String(parent.key))
    );
  });
}

export interface CascaderValueState {
  checked: SingleValueType[];
  half: SingleValueType[];
  missing: SingleValueType[];
}

export function getCascaderValueState(
  rawPaths: readonly SingleValueType[],
  _options: readonly Option[],
  fields: FilledCascaderFieldNames,
  entities: TreeEntities<Option>,
  multiple: boolean,
  checkStrictly: boolean,
): CascaderValueState {
  const exists: SingleValueType[] = [];
  const existKeys: string[] = [];
  const missing: SingleValueType[] = [];
  for (const path of rawPaths) {
    const key = toPathKey(path);
    const entity = entities.map.get(key);
    const found =
      !!entity &&
      entity.nodes.length === path.length &&
      entity.nodes.every((node, i) => node[fields.value] === path[i]);
    if (found) {
      exists.push(path);
      existKeys.push(key);
    } else {
      missing.push(path);
    }
  }
  if (!multiple || !rawPaths.length || checkStrictly)
    return { checked: exists, half: [], missing };
  const { checkedKeys, halfCheckedKeys } = conductCheck(
    existKeys,
    true,
    entities,
  );
  return {
    checked: checkedKeys.map((key) => pathOf(entities, String(key), fields)),
    half: halfCheckedKeys.map((key) => pathOf(entities, String(key), fields)),
    missing,
  };
}

/** Values shown as tags: missing paths plus the rolled-up checked paths. */
export function getDisplayPaths(
  state: CascaderValueState,
  entities: TreeEntities<Option>,
  fields: FilledCascaderFieldNames,
  checkStrictly: boolean,
  strategy: ShowCheckedStrategy,
) {
  const keys = state.checked.map(toPathKey);
  const kept = checkStrictly
    ? keys
    : formatCascaderStrategy(keys, entities, strategy);
  return [
    ...state.missing,
    ...kept.map((key) => pathOf(entities, key, fields)),
  ];
}

/** Next raw paths after toggling `path` (rc-cascader useSelect). */
export function selectCascaderPath(
  path: SingleValueType,
  state: CascaderValueState,
  entities: TreeEntities<Option>,
  fields: FilledCascaderFieldNames,
  multiple: boolean,
  checkStrictly: boolean,
  strategy: ShowCheckedStrategy,
): SingleValueType[] {
  if (!multiple) return [path];
  const key = toPathKey(path);
  const checkedKeys = state.checked.map(toPathKey);
  const inChecked = checkedKeys.includes(key);
  const inMissing = state.missing.some((item) => toPathKey(item) === key);
  let checked = state.checked;
  let missing = state.missing;
  if (inMissing && !inChecked) {
    missing = missing.filter((item) => toPathKey(item) !== key);
  } else if (checkStrictly) {
    checked = inChecked
      ? checked.filter((item) => toPathKey(item) !== key)
      : [...checked, path];
  } else {
    const nextKeys = inChecked
      ? checkedKeys.filter((item) => item !== key)
      : [...checkedKeys, key];
    const result = inChecked
      ? conductCheck(
          nextKeys,
          { checked: false, halfCheckedKeys: state.half.map(toPathKey) },
          entities,
        )
      : conductCheck(nextKeys, true, entities);
    checked = formatCascaderStrategy(
      result.checkedKeys.map(String),
      entities,
      strategy,
    ).map((item) => pathOf(entities, item, fields));
  }
  return [...missing, ...checked];
}

export function defaultDisplayRender(labels: ReactNode[], multiple: boolean) {
  const list = multiple ? labels.slice(-1) : labels;
  if (list.every((label) => ['string', 'number'].includes(typeof label)))
    return list.join(' / ');
  return list.flatMap((label, index) => {
    const keyed = isValidElement(label)
      ? // biome-ignore lint/suspicious/noArrayIndexKey: labels are positional path segments.
        cloneElement(label, { key: index })
      : label;
    return index === 0 ? [keyed] : [' / ', keyed];
  });
}

export interface CascaderSearchConfig<O = Option> {
  filter?: (inputValue: string, options: O[], fieldNames: never) => boolean;
  render?: (
    inputValue: string,
    path: O[],
    prefixCls: string,
    fieldNames: never,
  ) => ReactNode;
  sort?: (a: O[], b: O[], inputValue: string, fieldNames: never) => number;
  limit?: number | false;
}

/** Flattens matching paths into one search column (rc-cascader semantics). */
export function searchCascaderOptions(
  search: string,
  options: readonly Option[],
  fields: FilledCascaderFieldNames,
  config: CascaderSearchConfig,
  prefixCls: string,
  enableHalfPath: boolean,
): Option[] {
  if (!search) return [];
  const fieldNames = { ...fields } as never;
  const lowerSearch = search.toLowerCase();
  const filter =
    config.filter ??
    ((_text: string, path: Option[]) =>
      path.some((option) =>
        String(option[fields.label]).toLowerCase().includes(lowerSearch),
      ));
  const render =
    config.render ??
    ((_text: string, path: Option[]) =>
      path.map((option) => option[fields.label]).join(' / '));
  const limit =
    config.limit === undefined
      ? 50
      : config.limit && config.limit > 0
        ? config.limit
        : false;
  const results: Option[] = [];
  const dig = (
    list: readonly Option[],
    path: Option[],
    parentDisabled: boolean,
  ) => {
    for (const option of list) {
      if (!config.sort && limit !== false && results.length >= limit) return;
      const nextPath = [...path, option];
      const children = option[fields.children] as Option[] | undefined;
      const disabled = parentDisabled || !!option.disabled;
      if (
        (!children || children.length === 0 || enableHalfPath) &&
        filter(search, nextPath, fieldNames)
      ) {
        results.push({
          ...option,
          disabled,
          [fields.label]: render(search, nextPath, prefixCls, fieldNames),
          [SEARCH_PATH]: nextPath,
          [fields.children]: undefined,
        });
      }
      if (children) dig(children, nextPath, disabled);
    }
  };
  dig(options, [], false);
  if (config.sort) {
    const sort = config.sort;
    results.sort((a, b) =>
      sort(searchPathOf(a) ?? [], searchPathOf(b) ?? [], search, fieldNames),
    );
  }
  return limit !== false ? results.slice(0, limit) : results;
}

export function searchPathOf(option: Option): Option[] | undefined {
  return option[SEARCH_PATH as never] as Option[] | undefined;
}
