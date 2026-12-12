import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useFormLayout } from './form-context';
import type { FieldEntity } from './form-store';
import type { InternalNamePath, ListProps, Meta, Store } from './form-types';
import { startsWithPath } from './path-utils';
import { FormStoreContext, useNamePath } from './use-form';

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
  const { validateTrigger: formTrigger } = useFormLayout();
  const parentPrefix = useContext(ListPrefixContext);
  const fullPath = useNamePath(name, parentPrefix);

  const propsRef = useRef({
    fullPath,
    initialValue,
    rules,
    validateTrigger: validateTrigger ?? formTrigger,
    isListField,
  });
  propsRef.current = {
    fullPath,
    initialValue,
    rules,
    validateTrigger: validateTrigger ?? formTrigger,
    isListField,
  };

  const [, setTick] = useState(0);

  if (store && initialValue !== undefined) {
    store.ensureInitialValue(fullPath, initialValue);
  }

  useEffect(() => {
    if (!store) return;
    const entity: FieldEntity = {
      getNamePath: () => fullPath,
      getRules: () => propsRef.current.rules ?? [],
      getValidateTrigger: () => propsRef.current.validateTrigger,
      getValidateFirst: () => undefined,
      getMessageVariables: () => undefined,
      getInitialValue: () => propsRef.current.initialValue,
      hasInitialValue: () => propsRef.current.initialValue !== undefined,
      isListField: () => propsRef.current.isListField,
      isList: () => true,
      isPreserve: () => true,
      onStoreChange: (_snapshot, info, hasChangedAncestor) => {
        const currentPath = propsRef.current.fullPath;
        if (info.type === 'listUpdate') {
          if (startsWithPath(currentPath, info.path)) setTick((t) => t + 1);
          return;
        }
        if (
          info.type === 'reset' ||
          store.listLengthChanged(currentPath) ||
          hasChangedAncestor(currentPath)
        ) {
          setTick((t) => t + 1);
        }
      },
    };
    const unregister = store.registerField(entity);
    setTick((t) => t + 1);
    return unregister;
  }, [store, fullPath]);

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
