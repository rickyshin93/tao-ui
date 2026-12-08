import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { isEqual } from '../../utils/rc-compat';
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
import { matchNamePath, namePathKey, toNamePath } from './path-utils';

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
  const selectorRef = useRef(dependencies);
  selectorRef.current = dependencies;

  const last = useRef<{
    selector: typeof dependencies;
    keys: Set<string>;
    reads: Set<string>;
    selected: Value;
  } | null>(null);

  const computeValue = useCallback(
    (paths?: InternalNamePath[]): Value => {
      if (!store) return undefined as Value;
      const selector = selectorRef.current;
      if (typeof selector === 'function') {
        const previous = last.current;
        if (
          previous?.selector === selector &&
          previous.reads.size > 0 &&
          paths?.length &&
          paths.every(
            (path) =>
              path.length &&
              !previous.reads.has(String(path[0])) &&
              previous.keys.has(String(path[0])) ===
                store.hasFieldValue([path[0]]),
          )
        )
          return previous.selected;

        const source = store.getWatchSource();
        const reads = new Set<string>();
        const selected = (selector as (values: Values) => Value)(
          selectorValues(source, reads) as Values,
        );
        // A selector may return the argument itself or retain it inside an object.
        last.current =
          selected === null ||
          (typeof selected !== 'object' && typeof selected !== 'function')
            ? { selector, keys: source.keys, reads, selected }
            : null;
        return selected;
      }
      return store.readValue(watchPath) as Value;
    },
    [store, watchPath],
  );

  const [value, setValue] = useState<Value>(() => computeValue());
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    if (!store) return;
    const sync = (paths?: InternalNamePath[]) => {
      const next = computeValue(paths);
      if (!isEqual(valueRef.current, next)) {
        valueRef.current = next;
        setValue(() => next);
      }
    };
    sync();
    return store.registerWatch(watchPath, sync);
  }, [store, watchPath, computeValue]);

  return value;
}
