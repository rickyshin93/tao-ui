import { createContext, useCallback, useContext, useMemo, useRef } from 'react';
import type {
  FieldData,
  FormContextProps,
  FormInstance,
  FormProviderProps,
  Forms,
  Store,
} from './form-types';

const noop = () => {};

export const FormProviderContext = createContext<FormContextProps>({
  registerForm: noop,
  unregisterForm: noop,
});

/** Shares validation message defaults and cross-form events across child Forms. */
export function FormProvider({
  validateMessages,
  onFormChange,
  onFormFinish,
  children,
}: FormProviderProps) {
  const parent = useContext(FormProviderContext);
  const formsRef = useRef(new Map<string, FormInstance>());
  const snapshot = useRef<Forms | null>(null);
  const forms = useCallback(() => {
    snapshot.current ??= Object.fromEntries(formsRef.current);
    return snapshot.current;
  }, []);
  const {
    registerForm: registerParent,
    unregisterForm: unregisterParent,
    triggerFormChange: changeParent,
    triggerFormFinish: finishParent,
  } = parent;

  const registerForm = useCallback(
    (name: string, form: FormInstance) => {
      if (name) {
        formsRef.current.set(name, form);
        snapshot.current = null;
      }
      registerParent(name, form);
    },
    [registerParent],
  );

  const unregisterForm = useCallback(
    (name: string) => {
      if (name && formsRef.current.delete(name)) snapshot.current = null;
      unregisterParent(name);
    },
    [unregisterParent],
  );

  const triggerFormChange = useCallback(
    (name: string, changedFields: FieldData[]) => {
      onFormChange?.(name, { changedFields, forms: forms() });
      changeParent?.(name, changedFields);
    },
    [onFormChange, changeParent, forms],
  );

  const triggerFormFinish = useCallback(
    (name: string, values: Store) => {
      onFormFinish?.(name, { values, forms: forms() });
      finishParent?.(name, values);
    },
    [onFormFinish, finishParent, forms],
  );

  const value = useMemo<FormContextProps>(
    () => ({
      ...parent,
      validateMessages: validateMessages ?? parent.validateMessages,
      registerForm,
      unregisterForm,
      triggerFormChange: onFormChange ? triggerFormChange : changeParent,
      triggerFormFinish: onFormFinish ? triggerFormFinish : finishParent,
    }),
    [
      parent,
      validateMessages,
      onFormChange,
      onFormFinish,
      changeParent,
      finishParent,
      registerForm,
      unregisterForm,
      triggerFormChange,
      triggerFormFinish,
    ],
  );

  return (
    <FormProviderContext.Provider value={value}>
      {children}
    </FormProviderContext.Provider>
  );
}
