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
  triggerFormChange: noop,
  triggerFormFinish: noop,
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
  const formsRef = useRef<Forms>({});

  const registerForm = useCallback(
    (name: string, form: FormInstance) => {
      if (name) {
        formsRef.current = { ...formsRef.current, [name]: form };
      }
      parent.registerForm(name, form);
    },
    [parent],
  );

  const unregisterForm = useCallback(
    (name: string) => {
      if (name) {
        const next = { ...formsRef.current };
        delete next[name];
        formsRef.current = next;
      }
      parent.unregisterForm(name);
    },
    [parent],
  );

  const triggerFormChange = useCallback(
    (name: string, changedFields: FieldData[]) => {
      onFormChange?.(name, { changedFields, forms: formsRef.current });
      parent.triggerFormChange(name, changedFields);
    },
    [onFormChange, parent],
  );

  const triggerFormFinish = useCallback(
    (name: string, values: Store) => {
      onFormFinish?.(name, { values, forms: formsRef.current });
      parent.triggerFormFinish(name, values);
    },
    [onFormFinish, parent],
  );

  const value = useMemo<FormContextProps>(
    () => ({
      ...parent,
      validateMessages: validateMessages ?? parent.validateMessages,
      registerForm,
      unregisterForm,
      triggerFormChange,
      triggerFormFinish,
    }),
    [
      parent,
      validateMessages,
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
