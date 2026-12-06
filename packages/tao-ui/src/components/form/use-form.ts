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
  NamePath,
  Store,
  WatchOptions,
} from './form-types';
import {
  cloneStore,
  getByPath,
  namePathKey,
  startsWithPath,
  toNamePath,
} from './path-utils';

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
  const preserveWatch =
    options && typeof options === 'object' && 'preserve' in options
      ? Boolean(options.preserve)
      : false;
  const store =
    (resolvedForm ? getFormStore(resolvedForm) : undefined) ?? contextStore;

  const isFn = typeof dependencies === 'function';
  const watchPath = useMemo(
    () => (isFn ? [] : toNamePath(dependencies as NamePath)),
    [isFn, dependencies],
  );
  const selectorRef = useRef(dependencies);
  selectorRef.current = dependencies;

  const computeValue = useCallback((): Value => {
    if (!store) return undefined as Value;
    const allValues = store.getFieldsValue(true) as Values;
    if (typeof selectorRef.current === 'function') {
      return (selectorRef.current as (values: Values) => Value)(allValues);
    }
    if (watchPath.length === 0) {
      return (preserveWatch
        ? allValues
        : (store.getFieldsValue(true) as Values)) as unknown as Value;
    }
    const source = preserveWatch ? allValues : store.getFieldsValue(true);
    return cloneStore(getByPath(source, watchPath)) as Value;
  }, [store, watchPath, preserveWatch]);

  const [value, setValue] = useState<Value>(() => computeValue());
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    if (!store) return;
    const sync = () => {
      const next = computeValue();
      if (!isEqual(valueRef.current, next)) {
        valueRef.current = next;
        setValue(next);
      }
    };
    sync();
    return store.registerWatch((_values, _allValues, namePathList) => {
      if (
        typeof selectorRef.current === 'function' ||
        watchPath.length === 0 ||
        namePathList.length === 0 ||
        namePathList.some(
          (changed) =>
            startsWithPath(changed, watchPath) ||
            startsWithPath(watchPath, changed),
        )
      ) {
        sync();
      }
    });
  }, [store, watchPath, computeValue]);

  return value;
}
