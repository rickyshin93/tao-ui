import {
  type CSSProperties,
  cloneElement,
  createContext,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { TaoStatus } from '../../provider/tao-provider';
import type { SemanticClassNames, SemanticStyles } from '../../utils/semantic';
import { FormFieldView } from '../form-field/form-field-view';
import { FieldControl } from './field-control';
import { useFormLayout } from './form-context';
import { ListPrefixContext } from './form-list';
import type { FieldEntity, NotifyInfo } from './form-store';
import type {
  FormInstance,
  InternalNamePath,
  Meta,
  NamePath,
  Rule,
  StandardSchemaV1,
  Store,
} from './form-types';
import {
  getByPath,
  hasPath,
  matchNamePath,
  startsWithPath,
  toNamePath,
} from './path-utils';
import { FormStoreContext } from './use-form';

export type FormItemSemanticPart = 'root' | 'label' | 'error' | 'description';

export type FormItemValidateStatus = TaoStatus;

const NoStyleFeedbackContext = createContext<{
  visible: boolean;
  report: (id: string, errors: string[]) => void;
} | null>(null);

export type FormItemChildren<Values = Record<string, unknown>> =
  | ReactNode
  | ((
      control: Record<string, unknown>,
      meta: Meta,
      form: FormInstance<Values>,
    ) => ReactNode);

export interface FormItemProps<Values = Record<string, unknown>> {
  name?: NamePath<Values>;
  label?: ReactNode;
  /** Required mark; also inferred from `rules` entries with `required: true`. */
  required?: boolean;
  rules?: Rule[];
  /** Optional Standard Schema v1 validator (e.g. Zod, Valibot, ArkType). */
  schema?: StandardSchemaV1;
  /**
   * Manual message. Overrides the rule error when provided; shown in the
   * error slot while a status is active, otherwise in the description slot.
   */
  help?: ReactNode;
  /** Extra description rendered below the control (antd `extra`). */
  extra?: ReactNode;
  /** Manual status override; derived from rule errors when omitted. */
  validateStatus?: FormItemValidateStatus;
  initialValue?: unknown;
  /** Prop carrying the control value, e.g. `checked` for Switch. */
  valuePropName?: string;
  getValueFromEvent?: (...args: unknown[]) => unknown;
  /** Child prop that triggers value collection. Defaults to 'onChange'. */
  trigger?: string;
  validateTrigger?: string | string[] | false;
  /** Render the bound control without the label/message shell. */
  noStyle?: boolean;
  dependencies?: NamePath<Values>[];
  shouldUpdate?:
    | boolean
    | ((
        prevValues: Values,
        nextValues: Values,
        info: { source?: string },
      ) => boolean);
  normalize?: (
    value: unknown,
    prevValue: unknown,
    allValues: Record<string, unknown>,
  ) => unknown;
  preserve?: boolean;
  messageVariables?: Record<string, string>;
  validateFirst?: boolean | 'parallel';
  htmlFor?: string;
  className?: string;
  style?: CSSProperties;
  classNames?: SemanticClassNames<FormItemSemanticPart>;
  styles?: SemanticStyles<FormItemSemanticPart>;
  children?: FormItemChildren<Values>;
}

function defaultGetValueFromEvent(valuePropName: string, ...args: unknown[]) {
  const event = args[0];
  if (
    event &&
    typeof event === 'object' &&
    'target' in event &&
    event.target &&
    typeof event.target === 'object' &&
    valuePropName in event.target
  ) {
    return (event.target as Record<string, unknown>)[valuePropName];
  }
  return event;
}

const EMPTY_META: Meta = {
  touched: false,
  validating: false,
  validated: false,
  errors: [],
  warnings: [],
  name: [],
};

/**
 * antd-aligned form field: binds a control to the form store
 * (value/trigger injection, rules/schema validation, meta), rendered with
 * the same shell as FormField (label / required mark / error / description).
 *
 * With no `name`, `dependencies`, or `shouldUpdate`, it is purely
 * presentational — equivalent to FormField with `help`/`validateStatus`.
 */
export function FormItem<Values = Record<string, unknown>>({
  name,
  label,
  required,
  rules,
  schema,
  help,
  extra,
  validateStatus,
  initialValue,
  valuePropName,
  getValueFromEvent,
  trigger,
  validateTrigger,
  noStyle,
  dependencies,
  shouldUpdate,
  normalize,
  preserve,
  messageVariables,
  validateFirst,
  htmlFor,
  className,
  style,
  classNames,
  styles,
  children,
  ...shellProps
}: FormItemProps<Values>): ReactNode {
  const {
    layout,
    form: formInstance,
    validateTrigger: formValidateTrigger,
  } = useFormLayout();
  const formStore = useContext(FormStoreContext);
  const listPrefix = useContext(ListPrefixContext);
  const parentFeedback = useContext(NoStyleFeedbackContext);
  const feedbackId = `${useId()}-nostyle-error`;
  const [nestedErrors, setNestedErrors] = useState<Record<string, string[]>>(
    {},
  );
  const report = useCallback((id: string, errors: string[]) => {
    setNestedErrors((current) => {
      if (!errors.length && !current[id]) return current;
      if (errors.length) return { ...current, [id]: errors };
      const next = { ...current };
      delete next[id];
      return next;
    });
  }, []);
  const feedback = useMemo(
    () => ({ visible: help == null, report }),
    [help, report],
  );

  const resolvedNamePath = useMemo<InternalNamePath | undefined>(() => {
    if (name == null) return undefined;
    return [...listPrefix, ...toNamePath(name)];
  }, [listPrefix, name]);

  const resolvedDependencies = useMemo<InternalNamePath[]>(() => {
    if (!dependencies?.length) return [];
    return dependencies.map((dep) => toNamePath(dep));
  }, [dependencies]);

  const isBound =
    resolvedNamePath != null || dependencies != null || shouldUpdate != null;

  const seededRef = useRef(false);
  if (
    isBound &&
    formStore &&
    resolvedNamePath &&
    initialValue !== undefined &&
    !seededRef.current
  ) {
    formStore.ensureInitialValue(resolvedNamePath, initialValue);
    seededRef.current = true;
  }

  const [, setTick] = useState(0);
  const prevStoreRef = useRef<Store>(
    formStore ? formStore.getFieldsValue(true) : {},
  );
  const strictRecoveryRef = useRef<{
    path: InternalNamePath;
    hadValue: boolean;
    value: unknown;
  } | null>(null);

  const latestRef = useRef({
    resolvedNamePath,
    rules,
    schema,
    resolvedDependencies,
    effectiveValidateTrigger:
      validateTrigger !== undefined
        ? validateTrigger
        : (formValidateTrigger ?? trigger ?? 'onChange'),
    validateFirst,
    messageVariables,
    initialValue,
    isListField: listPrefix.length > 0,
    preserve: preserve ?? true,
    shouldUpdate,
    noStyle,
    parentFeedback,
    feedbackId,
  });
  latestRef.current = {
    resolvedNamePath,
    rules,
    schema,
    resolvedDependencies,
    effectiveValidateTrigger:
      validateTrigger !== undefined
        ? validateTrigger
        : (formValidateTrigger ?? trigger ?? 'onChange'),
    validateFirst,
    messageVariables,
    initialValue,
    isListField: listPrefix.length > 0,
    preserve: preserve ?? true,
    shouldUpdate,
    noStyle,
    parentFeedback,
    feedbackId,
  };

  useEffect(() => {
    if (!isBound || !formStore) return;

    // Restore value if a React StrictMode effect re-run removed a preserve=false field.
    const recovery = strictRecoveryRef.current;
    if (
      recovery &&
      resolvedNamePath &&
      matchNamePath(recovery.path, resolvedNamePath) &&
      recovery.hadValue &&
      !hasPath(formStore.getFieldsValue(true), resolvedNamePath)
    ) {
      formStore.ensureInitialValue(resolvedNamePath, recovery.value);
    }
    strictRecoveryRef.current = null;

    const entity: FieldEntity = {
      getNamePath: () => latestRef.current.resolvedNamePath ?? [],
      getRules: () => latestRef.current.rules ?? [],
      getSchema: () => latestRef.current.schema,
      getDependencies: () => latestRef.current.resolvedDependencies,
      getValidateTrigger: () => latestRef.current.effectiveValidateTrigger,
      getValidateFirst: () => latestRef.current.validateFirst,
      getMessageVariables: () => latestRef.current.messageVariables,
      getInitialValue: () => latestRef.current.initialValue,
      hasInitialValue: () => latestRef.current.initialValue !== undefined,
      isListField: () => latestRef.current.isListField,
      isList: () => false,
      isPreserve: () => latestRef.current.preserve,
      onStoreChange: (
        nextStore: Store,
        namePathList: InternalNamePath[] | null,
        info: NotifyInfo,
      ) => {
        const cur = latestRef.current;
        const myPath = cur.resolvedNamePath;
        let shouldRender = false;

        if (info.type === 'reset') {
          shouldRender = true;
        } else if (cur.shouldUpdate === true) {
          shouldRender = true;
        } else if (typeof cur.shouldUpdate === 'function') {
          shouldRender = cur.shouldUpdate(
            prevStoreRef.current as Values,
            nextStore as Values,
            { source: info.type },
          );
        } else if (
          cur.resolvedDependencies.length > 0 &&
          (!namePathList ||
            namePathList.some((changed) =>
              cur.resolvedDependencies.some(
                (dep) =>
                  startsWithPath(changed, dep) || matchNamePath(changed, dep),
              ),
            ))
        ) {
          shouldRender = true;
        } else if (myPath && myPath.length > 0) {
          shouldRender =
            !namePathList ||
            namePathList.some(
              (changed) =>
                matchNamePath(changed, myPath) ||
                startsWithPath(changed, myPath) ||
                startsWithPath(myPath, changed),
            );
        }

        prevStoreRef.current = nextStore;
        if (shouldRender) {
          setTick((t) => t + 1);
        }
      },
      onMetaChange: (meta) => {
        const cur = latestRef.current;
        if (cur.noStyle && cur.parentFeedback) {
          cur.parentFeedback.report(
            cur.feedbackId,
            meta.destroy ? [] : meta.errors,
          );
        }
      },
    };

    const unregister = formStore.registerField(entity);
    return () => {
      const path = latestRef.current.resolvedNamePath;
      const before =
        path && hasPath(formStore.getFieldsValue(true), path)
          ? {
              path: [...path],
              hadValue: true,
              value: getByPath(formStore.getFieldsValue(true), path),
            }
          : null;
      unregister();
      if (before && path && !hasPath(formStore.getFieldsValue(true), path)) {
        strictRecoveryRef.current = before;
      }
    };
  }, [isBound, formStore, resolvedNamePath]);

  const renderShell = (
    content: ReactNode,
    meta: Meta | undefined,
    control: Record<string, unknown> | null,
  ) => {
    const requiredMark =
      required ??
      rules?.some((rule) => {
        const entity =
          typeof rule === 'function'
            ? formInstance && rule(formInstance)
            : rule;
        return !!entity?.required && !entity.warningOnly;
      }) ??
      false;
    const status: FormItemValidateStatus | undefined =
      validateStatus ??
      (meta?.errors.length
        ? 'error'
        : meta?.warnings.length
          ? 'warning'
          : undefined);
    const message = help ?? meta?.errors[0] ?? meta?.warnings[0];
    const showAsStatus = message != null && status != null;
    const errorSlot = showAsStatus ? message : undefined;
    const descriptionSlot = !showAsStatus ? message : undefined;

    // Push the status into custom (non-host) controls that expose
    // status/error props (tao Input/Select/…); host elements would warn on
    // the unknown DOM attribute.
    let controlProps = control ?? undefined;
    const valueProp = valuePropName ?? 'value';
    const element =
      isValidElement<Record<string, unknown>>(content) &&
      content.type !== Fragment
        ? content
        : undefined;
    if (
      status &&
      element &&
      typeof element.type !== 'string' &&
      element.props.status == null &&
      element.props.error == null
    ) {
      controlProps = { ...controlProps, status };
    }
    if (
      controlProps &&
      valuePropName === 'checked' &&
      'checked' in controlProps &&
      (controlProps.checked === undefined ||
        (controlProps.checked === null && element?.type === 'input'))
    ) {
      controlProps = { ...controlProps, checked: false };
    }
    // Native controls need a concrete empty value to remain controlled.
    if (controlProps && valueProp === 'value' && controlProps.value == null) {
      if (element?.type === 'select') {
        controlProps = {
          ...controlProps,
          value: element.props.multiple ? [] : '',
        };
      } else if (element?.type === 'input' || element?.type === 'textarea') {
        controlProps = { ...controlProps, value: '' };
      }
    }
    // Compose field collection/validation handlers with child handlers.
    // Render-prop consumers already receive control handlers directly.
    if (controlProps && element) {
      for (const [prop, handler] of Object.entries(controlProps)) {
        const childHandler = element.props[prop];
        if (
          prop !== valueProp &&
          typeof handler === 'function' &&
          typeof childHandler === 'function'
        ) {
          controlProps = {
            ...controlProps,
            [prop]:
              typeof children === 'function'
                ? childHandler
                : (...args: unknown[]) => {
                    handler(...args);
                    childHandler(...args);
                  },
          };
        }
      }
    }
    const collect = control?.onChange;
    const valueChange =
      (trigger ?? 'onChange') === 'onChange' &&
      valueProp === 'value' &&
      typeof collect === 'function'
        ? {
            onChange: controlProps?.onChange,
            collect: (value: unknown) => collect(value),
          }
        : null;

    if (noStyle) {
      if (!element) return content;
      // A labelled parent Form.Item clones its id/aria wiring onto this item.
      const inherited = Object.fromEntries(
        Object.entries(shellProps).filter(
          ([key]) =>
            element.props[key] == null &&
            !(key === 'aria-labelledby' && element.props['aria-label']),
        ),
      );
      const errors = meta?.errors ?? [];
      const describedBy = [
        element.props['aria-describedby'] ?? inherited['aria-describedby'],
        parentFeedback?.visible && errors.length ? feedbackId : undefined,
      ]
        .filter(Boolean)
        .join(' ');
      const child = cloneElement(element, {
        ...inherited,
        ...controlProps,
        'aria-describedby': describedBy || undefined,
        'aria-invalid':
          errors.length > 0
            ? true
            : (element.props['aria-invalid'] ?? inherited['aria-invalid']),
      });
      return name != null && meta ? (
        <FieldControl name={meta.name} valueChange={valueChange}>
          {child}
        </FieldControl>
      ) : (
        child
      );
    }

    return (
      <NoStyleFeedbackContext.Provider value={feedback}>
        <FormFieldView
          formItem
          reserveMessage={
            Boolean(rules?.length || schema) ||
            help != null ||
            extra != null ||
            validateStatus != null
          }
          label={label}
          htmlFor={htmlFor}
          required={requiredMark}
          error={errorSlot}
          nestedErrors={help == null ? nestedErrors : undefined}
          invalid={status === 'error'}
          warning={status === 'warning'}
          description={descriptionSlot}
          extra={extra}
          layout={layout}
          controlProps={controlProps}
          renderControl={
            name != null && meta
              ? (child: ReactElement<Record<string, unknown>>) => (
                  <FieldControl name={meta.name} valueChange={valueChange}>
                    {child}
                  </FieldControl>
                )
              : undefined
          }
          className={className}
          style={style}
          classNames={classNames}
          styles={styles}
        >
          {content}
        </FormFieldView>
      </NoStyleFeedbackContext.Provider>
    );
  };

  // Purely presentational — no binding requested.
  if (!isBound) {
    return renderShell(children as ReactNode, undefined, null);
  }

  const valueProp = valuePropName ?? 'value';
  const triggerProp = trigger ?? 'onChange';
  const meta: Meta =
    formStore && resolvedNamePath
      ? formStore.getMeta(resolvedNamePath)
      : EMPTY_META;

  let control: Record<string, unknown> = {};
  if (resolvedNamePath != null) {
    const currentVal = formStore
      ? getByPath(formStore.getFieldsValue(true), resolvedNamePath)
      : undefined;

    control = {
      [valueProp]: currentVal,
      [triggerProp]: (...args: unknown[]) => {
        if (!formStore) return;
        const extracted = getValueFromEvent
          ? getValueFromEvent(...args)
          : defaultGetValueFromEvent(valueProp, ...args);
        const prevVal = getByPath(
          formStore.getFieldsValue(true),
          resolvedNamePath,
        );
        const finalVal = normalize
          ? normalize(extracted, prevVal, formStore.getFieldsValue(true))
          : extracted;
        formStore.dispatchValueChange(resolvedNamePath, finalVal, {
          triggerName: triggerProp,
        });
      },
    };

    const effectiveTrigger =
      validateTrigger !== undefined
        ? validateTrigger
        : (formValidateTrigger ?? triggerProp);
    if (effectiveTrigger !== false) {
      const triggerList = Array.isArray(effectiveTrigger)
        ? effectiveTrigger
        : [effectiveTrigger];
      for (const trig of triggerList) {
        if (trig !== triggerProp) {
          control[trig] = () => {
            void formStore?.validateMatchingTrigger(resolvedNamePath, trig);
          };
        }
      }
    }
  }

  const content =
    typeof children === 'function'
      ? children(control, meta, formInstance as FormInstance<Values>)
      : children;

  return renderShell(content, meta, resolvedNamePath != null ? control : null);
}
