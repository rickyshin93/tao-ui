import {
  createContext,
  useContext,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import { FormStore } from './form-store';
import type {
  FieldRegistry,
  FormInstance,
  FormScrollOptions,
  InternalNamePath,
  NamePath,
  Store,
  WatchOptions,
} from './form-types';
import {
  matchNamePath,
  namePathKey,
  sameFieldValue,
  toNamePath,
} from './path-utils';

import { selectorValues } from './watch-selector';

export type { FieldRegistry, FieldTarget } from './form-types';
export type { FormInstance, FormScrollOptions };

const formStores = new WeakMap<object, FormStore>();

export function getFormStore<Values = Store>(
  form?: FormInstance<Values>,
): FormStore<Values> | undefined {
  return form
    ? (formStores.get(form) as FormStore<Values> | undefined)
    : undefined;
}

export function getFieldRegistry(form: object): FieldRegistry | undefined {
  return formStores.get(form)?.fieldRegistry;
}

export function fieldKey(name: unknown): string {
  return namePathKey(toNamePath(name as NamePath));
}

export function useNamePath(name?: NamePath | null, prefix?: InternalNamePath) {
  const path = toNamePath(name);
  const full = prefix?.length ? [...prefix, ...path] : path;
  const previous = useRef<InternalNamePath>([]);
  if (!matchNamePath(previous.current, full)) previous.current = [...full];
  return previous.current;
}

export const FormStoreContext = createContext<FormStore | null>(null);

// biome-ignore lint/suspicious/noExplicitAny: preserve the existing Form.useForm() inference when no value type is supplied
export function useForm<Values = any>(
  form?: FormInstance<Values>,
): [FormInstance<Values>] {
  const storeRef = useRef<FormStore<Values> | null>(null);
  const instance = useMemo(() => {
    if (form) return form;
    if (!storeRef.current) {
      const store = new FormStore<Values>();
      formStores.set(store.instance, store as unknown as FormStore);
      storeRef.current = store;
    }
    return storeRef.current.instance;
  }, [form]);
  return [instance];
}

// biome-ignore lint/suspicious/noExplicitAny: support both path and selector watchers cleanly
export function useWatch<Value = any, Values = any>(
  dependencies: NamePath<Values> | ((values: Values) => Value),
  options?: FormInstance<Values> | WatchOptions<FormInstance<Values>>,
): Value {
  const contextStore = useContext(FormStoreContext);
  const resolvedForm =
    options && typeof options === 'object' && 'getFieldValue' in options
      ? options
      : (options as WatchOptions<FormInstance<Values>> | undefined)?.form;
  const store =
    (resolvedForm ? getFormStore(resolvedForm) : undefined) ?? contextStore;

  const watchPath = useNamePath(
    typeof dependencies === 'function' ? undefined : (dependencies as NamePath),
  );
  const selector =
    typeof dependencies === 'function'
      ? (dependencies as (values: Values) => Value)
      : undefined;
  const watch = useMemo(() => {
    let revision: number | undefined;
    let value: Value;
    let previous: { keys: Set<string>; reads: Set<string> } | undefined;

    const read = (paths?: InternalNamePath[]): Value => {
      if (!store) return undefined as Value;
      if (!selector) return store.readValue(watchPath) as Value;
      const last = previous;
      if (
        last?.reads.size &&
        paths?.length &&
        paths.every(
          (path) =>
            path.length &&
            !last.reads.has(String(path[0])) &&
            last.keys.has(String(path[0])) === store.hasFieldValue([path[0]]),
        )
      )
        return value;

      const source = store.getWatchSource();
      const reads = new Set<string>();
      const selected = selector(selectorValues(source, reads) as Values);
      // A selector may return the argument itself or retain it inside an object.
      previous =
        selected === null ||
        (typeof selected !== 'object' && typeof selected !== 'function')
          ? { keys: source.keys, reads }
          : undefined;
      return selected;
    };

    const snapshot = (paths?: InternalNamePath[]) => {
      const current = store?.getValueRevision();
      if (revision !== current) {
        const next = read(paths);
        if (!sameFieldValue(value, next)) value = next;
        revision = current;
      }
      return value;
    };
    const subscribe = (notify: () => void) => {
      if (!store) return () => {};
      return store.registerWatch(watchPath, (paths) => {
        const before = value;
        if (!Object.is(before, snapshot(paths))) notify();
      });
    };
    return { subscribe, snapshot };
  }, [store, selector, watchPath]);

  return useSyncExternalStore(watch.subscribe, watch.snapshot, watch.snapshot);
}
