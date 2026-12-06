import type { InternalNamePath, NamePath, Store } from './form-types';

/** Normalize a `NamePath` into an array of string/number segments. */
export function toNamePath(name?: NamePath | null): InternalNamePath {
  if (name === undefined || name === null) return [];
  if (Array.isArray(name)) return name as InternalNamePath;
  return [name as string | number];
}

/** Collision-free map key for an internal name path (preserves `a_b` vs `['a', 'b']`). */
export function namePathKey(path: InternalNamePath): string {
  return JSON.stringify(path);
}

/** True when two internal paths have identical segments. */
export function matchNamePath(
  a: InternalNamePath,
  b: InternalNamePath,
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/** True when `path` equals `prefix` or sits nested beneath `prefix`. */
export function startsWithPath(
  path: InternalNamePath,
  prefix: InternalNamePath,
): boolean {
  if (prefix.length === 0) return true;
  if (path.length < prefix.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (path[i] !== prefix[i]) return false;
  }
  return true;
}

/** True for plain object records, excluding Arrays, Dates, Dayjs, Files, etc. */
export function isPlainObject(
  value: unknown,
): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** Shallowly clone plain objects and arrays recursively while keeping instances intact. */
export function cloneStore<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => cloneStore(item)) as unknown as T;
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      out[key] = cloneStore(value[key]);
    }
    return out as T;
  }
  return value;
}

/** Read a nested value by path; returns `undefined` when any segment is missing. */
export function getByPath(store: unknown, path: InternalNamePath): unknown {
  let current: unknown = store;
  for (const segment of path) {
    if (current === null || current === undefined) return undefined;
    if (typeof current !== 'object') return undefined;
    current = (current as Record<string | number, unknown>)[segment];
  }
  return current;
}

/** True when `path` exists as an own property along every segment (even if value is `undefined`). */
export function hasPath(store: unknown, path: InternalNamePath): boolean {
  if (path.length === 0) return true;
  let current: unknown = store;
  for (const segment of path) {
    if (
      current === null ||
      current === undefined ||
      typeof current !== 'object'
    ) {
      return false;
    }
    if (!Object.hasOwn(current as object, segment)) return false;
    current = (current as Record<string | number, unknown>)[segment];
  }
  return true;
}

/** Immutably set `value` at `path` inside `store`. */
export function setByPath(
  store: Store,
  path: InternalNamePath,
  value: unknown,
  removeIfUndefined = false,
): Store {
  if (path.length === 0) {
    return isPlainObject(value) ? { ...value } : store;
  }
  if (removeIfUndefined && value === undefined) {
    return removeByPath(store, path);
  }
  const setRec = (current: unknown, index: number): unknown => {
    const segment = path[index];
    const isArrayContainer =
      Array.isArray(current) ||
      (!isPlainObject(current) && typeof segment === 'number');
    const copy: Record<string | number, unknown> | unknown[] = Array.isArray(
      current,
    )
      ? [...current]
      : isPlainObject(current)
        ? { ...current }
        : isArrayContainer
          ? []
          : {};

    if (index === path.length - 1) {
      (copy as Record<string | number, unknown>)[segment] = value;
      return copy;
    }

    const existing =
      current !== null && current !== undefined && typeof current === 'object'
        ? (current as Record<string | number, unknown>)[segment]
        : undefined;
    (copy as Record<string | number, unknown>)[segment] = setRec(
      existing,
      index + 1,
    );
    return copy;
  };

  return setRec(store, 0) as Store;
}

/** Immutably delete a leaf property at `path` (does not shift array indices). */
export function removeByPath(store: Store, path: InternalNamePath): Store {
  if (path.length === 0) return {};
  const removeRec = (current: unknown, index: number): unknown => {
    if (
      current === null ||
      current === undefined ||
      typeof current !== 'object'
    ) {
      return current;
    }
    const segment = path[index];
    if (!Object.hasOwn(current as object, segment)) {
      return current;
    }
    const copy = Array.isArray(current) ? [...current] : { ...current };
    if (index === path.length - 1) {
      if (Array.isArray(copy) && typeof segment === 'number') {
        copy[segment] = undefined;
      } else {
        delete (copy as Record<string | number, unknown>)[segment];
      }
      return copy;
    }
    const next = removeRec(
      (current as Record<string | number, unknown>)[segment],
      index + 1,
    );
    (copy as Record<string | number, unknown>)[segment] = next;
    return copy;
  };
  return removeRec(store, 0) as Store;
}

/**
 * Deeply merge `source` plain objects into `target`, preserving explicit
 * `undefined` own keys (matching antd `setFieldsValue({ field: undefined })`).
 */
export function mergeValues(target: Store, source: unknown): Store {
  if (!isPlainObject(source)) return target;
  const out: Store = isPlainObject(target) ? { ...target } : {};
  for (const key of Object.keys(source)) {
    const incoming = source[key];
    const existing = out[key];
    if (isPlainObject(incoming) && isPlainObject(existing)) {
      out[key] = mergeValues(existing, incoming);
    } else {
      out[key] = isPlainObject(incoming) ? cloneStore(incoming) : incoming;
    }
  }
  return out;
}

/** Collect all leaf/nested paths present inside a partial values object. */
export function collectChangedPaths(
  values: unknown,
  prefix: InternalNamePath = [],
): InternalNamePath[] {
  if (!isPlainObject(values)) {
    return prefix.length ? [prefix] : [];
  }
  const keys = Object.keys(values);
  if (keys.length === 0) {
    return prefix.length ? [prefix] : [];
  }
  const paths: InternalNamePath[] = [];
  for (const key of keys) {
    const nextPath = [...prefix, key];
    const val = values[key];
    if (isPlainObject(val) && Object.keys(val).length > 0) {
      paths.push(...collectChangedPaths(val, nextPath));
    } else {
      paths.push(nextPath);
    }
  }
  return paths;
}
