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
      put(out, key, cloneStore(value[key]));
    }
    return out as T;
  }
  return value;
}

/** Compare detached form data, preserving key order, array holes and opaque instances. */
export function sameFieldValue(previous: unknown, next: unknown): boolean {
  if (Object.is(previous, next)) return true;
  if (Array.isArray(previous)) {
    if (!Array.isArray(next) || previous.length !== next.length) return false;
  } else if (!isPlainObject(previous) || !isPlainObject(next)) {
    return false;
  }
  const keys = Object.keys(previous);
  const nextKeys = Object.keys(next);
  return (
    keys.length === nextKeys.length &&
    keys.every(
      (key, index) =>
        key === nextKeys[index] &&
        sameFieldValue(Reflect.get(previous, key), Reflect.get(next, key)),
    )
  );
}

/** Read a nested own value, returning the fallback only when a segment is missing. */
export function getByPath(
  store: unknown,
  path: InternalNamePath,
  fallback?: symbol,
): unknown {
  let current: unknown = store;
  for (const segment of path) {
    if (
      typeof current !== 'object' ||
      current === null ||
      !Object.hasOwn(current, segment)
    )
      return fallback;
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

/** Write only to owned containers, including field names inherited from Object.prototype. */
function put(target: Store, key: string | number, value: unknown) {
  if (key === '__proto__') {
    Object.defineProperty(target, key, {
      value,
      writable: true,
      configurable: true,
      enumerable: true,
    });
  } else {
    target[key] = value;
  }
}

/** The caller owns the store and the inserted value. Writes touch only the path. */
export function setByPath(
  store: Store,
  path: InternalNamePath,
  value: unknown,
): Store {
  if (!path.length) return isPlainObject(value) ? value : store;
  let parent = store;
  for (let index = 0; index < path.length - 1; index++) {
    const key = path[index];
    const child = Object.hasOwn(parent, key) ? parent[key] : undefined;
    if (!Array.isArray(child) && !isPlainObject(child)) {
      put(parent, key, typeof path[index + 1] === 'number' ? [] : {});
    }
    parent = parent[key];
  }
  put(parent, path[path.length - 1], value);
  return store;
}

export function removeByPath(store: Store, path: InternalNamePath): Store {
  if (!path.length) return {};
  if (!hasPath(store, path)) return store;
  let parent = store;
  for (const segment of path.slice(0, -1)) {
    const child = parent[segment];
    // Class instances are opaque leaf values shared with the caller.
    if (!Array.isArray(child) && !isPlainObject(child))
      put(parent, segment, { ...child });
    parent = parent[segment];
  }
  const key = path[path.length - 1];
  if (Array.isArray(parent) && typeof key === 'number') parent[key] = undefined;
  else delete (parent as Store)[key];
  return store;
}

/** Merge into an owned store, detaching incoming plain objects and arrays. */
export function mergeValues(
  target: Store,
  source: Store,
  changedPaths?: InternalNamePath[],
  prefix: InternalNamePath = [],
): Store {
  const keys = Object.keys(source);
  for (const key of keys) {
    const incoming = source[key];
    const existing = Object.hasOwn(target, key) ? target[key] : undefined;
    if (isPlainObject(incoming) && isPlainObject(existing)) {
      mergeValues(
        existing,
        incoming,
        changedPaths,
        changedPaths ? [...prefix, key] : prefix,
      );
    } else {
      const value = cloneStore(incoming);
      if (
        changedPaths &&
        Object.hasOwn(target, key) &&
        sameFieldValue(existing, value)
      )
        continue;
      put(target, key, value);
      // Replacing a branch also invalidates any descendants it used to contain.
      changedPaths?.push([...prefix, key]);
    }
  }
  return target;
}
