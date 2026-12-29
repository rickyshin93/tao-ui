import {
  type ComponentType,
  createElement,
  forwardRef,
  type ReactNode,
  useContext,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { mergeValidateMessages } from '../../provider/merge-locale';
import { type TaoSize, useTaoConfig } from '../../provider/tao-context';
import { TaoProvider } from '../../provider/tao-provider';
import {
  cx,
  type SemanticClassNames,
  type SemanticStyles,
} from '../../utils/semantic';
import { FormLayoutContext } from './form-context';
import { FormItem, type FormItemProps } from './form-item';
import { FormList } from './form-list';
import { FormProvider, FormProviderContext } from './form-provider';
import type {
  BaseFormHTMLProps,
  Callbacks,
  FieldData,
  FormInstance,
  Store,
  ValidateMessages,
} from './form-types';
import {
  FormStoreContext,
  getFieldRegistry,
  getFormStore,
  useForm,
  useWatch,
} from './use-form';
import './form.css';

export type FormSemanticPart = 'root';

type FormRenderProps<Values> = (
  values: Values,
  form: FormInstance<Values>,
) => ReactNode;

export interface FormProps<Values = Record<string, unknown>>
  extends BaseFormHTMLProps {
  form?: FormInstance<Values>;
  initialValues?: Store;
  fields?: FieldData<Values>[];
  name?: string;
  validateMessages?: ValidateMessages;
  onValuesChange?: Callbacks<Values>['onValuesChange'];
  onFieldsChange?: Callbacks<Values>['onFieldsChange'];
  onFinish?: Callbacks<Values>['onFinish'];
  onFinishFailed?: Callbacks<Values>['onFinishFailed'];
  validateTrigger?: string | string[] | false;
  preserve?: boolean;
  clearOnDestroy?: boolean;
  // biome-ignore lint/suspicious/noExplicitAny: allow arbitrary wrapper element or React component
  component?: false | string | ComponentType<any>;
  /** Label/control arrangement inherited by Form.Item. Defaults to 'vertical'. */
  layout?: 'vertical' | 'horizontal';
  /** Cascades a control size to everything inside the form. */
  size?: TaoSize;
  /** Disables every tao-ui control inside the form (e.g. while submitting). */
  disabled?: boolean;
  children?: ReactNode | FormRenderProps<Values>;
  classNames?: SemanticClassNames<FormSemanticPart>;
  styles?: SemanticStyles<FormSemanticPart>;
}

function FormInner<Values = Record<string, unknown>>(
  {
    layout = 'vertical',
    size,
    disabled,
    children,
    className,
    style,
    classNames,
    styles,
    form,
    initialValues,
    fields,
    name,
    validateMessages,
    onValuesChange,
    onFieldsChange,
    onFinish,
    onFinishFailed,
    validateTrigger,
    preserve = true,
    clearOnDestroy = false,
    component = 'form',
    ...htmlProps
  }: FormProps<Values>,
  ref: React.Ref<FormInstance<Values>>,
) {
  const { locale } = useTaoConfig();
  const formContext = useContext(FormProviderContext);
  const [instance] = useForm(form);
  const store = getFormStore(instance);

  useImperativeHandle(ref, () => instance, [instance]);

  const initial = useRef<{
    store: typeof store;
    values: typeof initialValues;
  } | null>(null);
  if (store && initial.current?.store !== store) {
    store.setInitialValues(initialValues, true);
    initial.current = { store, values: initialValues };
  }

  const mergedValidateMessages = useMemo(
    () =>
      mergeValidateMessages(
        mergeValidateMessages(locale.form, formContext.validateMessages),
        validateMessages,
      ),
    [locale.form, formContext.validateMessages, validateMessages],
  );

  useLayoutEffect(() => {
    if (!store) return;
    store.setPreserve(preserve);
    store.setValidateMessages(mergedValidateMessages);
    store.setCallbacks({
      onValuesChange,
      onFieldsChange,
      onFinish,
      onFinishFailed,
    });
    store.setProviderBridge({
      formName: name,
      onProviderChange: formContext.triggerFormChange,
      onProviderFinish: formContext.triggerFormFinish,
    });
  });

  useEffect(() => {
    if (store && initial.current?.values !== initialValues) {
      store.setInitialValues(initialValues, false);
      initial.current = { store, values: initialValues };
    }
  }, [store, initialValues]);

  useEffect(() => {
    if (fields && store) {
      store.setFields(fields, false);
    }
  }, [store, fields]);

  const { registerForm, unregisterForm } = formContext;
  useEffect(() => {
    if (!name) return;
    registerForm(name, instance as FormInstance);
    return () => {
      unregisterForm(name);
    };
  }, [name, instance, registerForm, unregisterForm]);

  useEffect(() => {
    return () => {
      store?.destroyForm(clearOnDestroy);
    };
  }, [store, clearOnDestroy]);

  const isRenderProp = typeof children === 'function';
  const [, setRenderTick] = useState(0);
  useEffect(() => {
    if (!isRenderProp || !store) return;
    return store.subscribe(() => setRenderTick((t) => t + 1));
  }, [isRenderProp, store]);

  const resolvedChildren = isRenderProp
    ? (children as FormRenderProps<Values>)(
        (store?.getFieldsValue(true) ?? {}) as Values,
        instance,
      )
    : children;

  const layoutValue = useMemo(
    () => ({
      layout,
      form: instance as FormInstance,
      fields: getFieldRegistry(instance),
      validateTrigger,
    }),
    [layout, instance, validateTrigger],
  );

  const formElement =
    component === false
      ? resolvedChildren
      : createElement(
          component,
          {
            ...htmlProps,
            id: name,
            'data-tao-form': '',
            className: cx(classNames?.root, className),
            style: { ...styles?.root, ...style },
            onSubmit: (event: React.FormEvent<HTMLFormElement>) => {
              event.preventDefault();
              event.stopPropagation();
              store?.submit();
            },
            onReset: (event: React.FormEvent<HTMLFormElement>) => {
              event.preventDefault();
              store?.resetFields();
              htmlProps.onReset?.(event);
            },
          },
          resolvedChildren,
        );

  return (
    <FormStoreContext.Provider
      value={
        (store as unknown as React.ContextType<typeof FormStoreContext>) ?? null
      }
    >
      <FormLayoutContext.Provider value={layoutValue}>
        {/* size/disabled ride the existing provider cascade — controls inside
            Form.Items pick them up without per-item plumbing. */}
        <TaoProvider size={size} disabled={disabled}>
          {formElement}
        </TaoProvider>
      </FormLayoutContext.Provider>
    </FormStoreContext.Provider>
  );
}

const ForwardedForm = forwardRef(FormInner) as <
  Values = Record<string, unknown>,
>(
  props: FormProps<Values> & { ref?: React.Ref<FormInstance<Values>> },
) => React.ReactElement;

/**
 * Returns the enhanced instance of the enclosing Form.
 */
function useFormInstance<
  Values = Record<string, unknown>,
>(): FormInstance<Values> {
  return useContext(FormLayoutContext).form as FormInstance<Values>;
}

export const Form = Object.assign(ForwardedForm, {
  Item: FormItem,
  List: FormList,
  Provider: FormProvider,
  useForm,
  useWatch,
  useFormInstance,
});

export type { FormItemProps };
