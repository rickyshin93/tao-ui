import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { FieldEntity, NotifyInfo } from './form-store';
import type { InternalNamePath, ListProps, Meta, Store } from './form-types';
import { matchNamePath, startsWithPath, toNamePath } from './path-utils';
import { FormStoreContext } from './use-form';

export const ListPrefixContext = createContext<InternalNamePath>([]);

/**
 * Dynamic array field container (`Form.List`), managing stable row keys and
 * array mutations (`add` / `remove` / `move`).
 */
export function FormList<Values = Store>({
  name,
  initialValue,
  rules,
  validateTrigger,
  isListField = false,
  children,
}: ListProps<Values>) {
  const store = useContext(FormStoreContext);
  const parentPrefix = useContext(ListPrefixContext);
  const fullPath = useMemo(
    () => [...parentPrefix, ...toNamePath(name)],
    [parentPrefix, name],
  );

  const propsRef = useRef({
    fullPath,
    initialValue,
    rules,
    validateTrigger,
    isListField,
  });
  propsRef.current = {
    fullPath,
    initialValue,
    rules,
    validateTrigger,
    isListField,
  };

  const [, setTick] = useState(0);

  if (store && initialValue !== undefined) {
    store.ensureInitialValue(fullPath, initialValue);
  }

  useEffect(() => {
    if (!store) return;
    const entity: FieldEntity = {
      getNamePath: () => propsRef.current.fullPath,
      getRules: () => propsRef.current.rules ?? [],
      getDependencies: () => [],
      getValidateTrigger: () => propsRef.current.validateTrigger,
      getValidateFirst: () => undefined,
      getMessageVariables: () => undefined,
      getInitialValue: () => propsRef.current.initialValue,
      hasInitialValue: () => propsRef.current.initialValue !== undefined,
      isListField: () => propsRef.current.isListField,
      isList: () => true,
      isPreserve: () => true,
      onStoreChange: (
        _snapshot: Store,
        namePathList: InternalNamePath[] | null,
        info: NotifyInfo,
      ) => {
        const currentPath = propsRef.current.fullPath;
        if (
          info.type === 'reset' ||
          info.type === 'listUpdate' ||
          info.type === 'validateFinish' ||
          !namePathList ||
          namePathList.some(
            (p) =>
              startsWithPath(p, currentPath) || matchNamePath(p, currentPath),
          )
        ) {
          setTick((t) => t + 1);
        }
      },
    };
    const unregister = store.registerField(entity);
    setTick((t) => t + 1);
    return unregister;
  }, [store]);

  const fields = store ? store.getListFields(fullPath) : [];
  const meta: Meta = store
    ? store.getMeta(fullPath)
    : {
        touched: false,
        validating: false,
        validated: false,
        errors: [],
        warnings: [],
        name: fullPath,
      };

  const operations = useMemo(
    () => ({
      add: (defaultValue?: unknown, index?: number) => {
        store?.listAdd(propsRef.current.fullPath, defaultValue, index);
      },
      remove: (index: number | number[]) => {
        store?.listRemove(propsRef.current.fullPath, index);
      },
      move: (from: number, to: number) => {
        store?.listMove(propsRef.current.fullPath, from, to);
      },
    }),
    [store],
  );

  if (!children) return null;
  return (
    <ListPrefixContext.Provider value={fullPath}>
      {children(fields, operations, meta)}
    </ListPrefixContext.Provider>
  );
}
