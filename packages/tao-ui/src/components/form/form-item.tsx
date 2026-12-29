import {
  type CSSProperties,
  cloneElement,
  createContext,
  type FocusEvent,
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
import { useCommittedRef } from '../../utils/refs';
import type { SemanticClassNames, SemanticStyles } from '../../utils/semantic';
import { FormFieldView } from '../form-field/form-field-view';
import { FieldControl } from './field-control';
import { useFormLayout } from './form-context';
import { ListPrefixContext } from './form-list';
import type { FieldEntity } from './form-store';
import type {
  FormInstance,
  InternalNamePath,
  Meta,
  NamePath,
  Rule,
  StandardSchemaV1,
  Store,
} from './form-types';
import { matchNamePath, toNamePath } from './path-utils';
import { FormStoreContext, useNamePath } from './use-form';

export type FormItemSemanticPart = 'root' | 'label' | 'error' | 'description';

export type FormItemValidateStatus = TaoStatus;

const NoStyleFeedbackContext = createContext<{
  visible: boolean;
  report: (id: string, errors: ReactNode[]) => void;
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
  const [nestedErrors, setNestedErrors] = useState<Record<string, ReactNode[]>>(
    {},
  );
  const report = useCallback((id: string, errors: ReactNode[]) => {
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

  const fullPath = useNamePath(name, listPrefix);
  const resolvedNamePath = name == null ? undefined : fullPath;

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
  const [resetKey, setResetKey] = useState(0);
  const prevStoreRef = useRef<Store | null>(null);
  const compareStores = typeof shouldUpdate === 'function';
  const observeAll = compareStores || shouldUpdate === true;
  const strictRecoveryRef = useRef<{
    path: InternalNamePath;
    hadValue: boolean;
    value: unknown;
  } | null>(null);

  const fieldOptions = {
    rules,
    schema,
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

  const latestRef = useCommittedRef(fieldOptions);

  const entity = useMemo<FieldEntity>(
    () => ({
      getNamePath: () => resolvedNamePath ?? [],
      getRules: () => latestRef.current.rules ?? [],
      getSchema: () => latestRef.current.schema,
      getValidateTrigger: () => latestRef.current.effectiveValidateTrigger,
      getValidateFirst: () => latestRef.current.validateFirst,
      getMessageVariables: () => latestRef.current.messageVariables,
      getInitialValue: () => latestRef.current.initialValue,
      hasInitialValue: () => latestRef.current.initialValue !== undefined,
      isListField: () => latestRef.current.isListField,
      isList: () => false,
      isPreserve: () => latestRef.current.preserve,
      onStoreChange: (snapshot, info, hasChangedAncestor) => {
        // Reset local drafts even when the committed value stays the same.
        if (
          info.type === 'reset' &&
          resolvedNamePath &&
          hasChangedAncestor(resolvedNamePath)
        ) {
          setResetKey((key) => key + 1);
        }
        const cur = latestRef.current;
        if (typeof cur.shouldUpdate === 'function') {
          const previous = prevStoreRef.current;
          const next = snapshot();
          prevStoreRef.current = next;
          if (
            info.type !== 'reset' &&
            !cur.shouldUpdate(previous as Values, next as Values, {
              source: info.type,
            })
          )
            return;
        }
        setTick((t) => t + 1);
      },
      onMetaChange: (meta) => {
        const cur = latestRef.current;
        if (cur.noStyle && cur.parentFeedback) {
          cur.parentFeedback.report(
            cur.feedbackId,
            meta.destroy || !meta.errors.length
              ? []
              : (formStore?.getFeedback(meta.name) ?? meta.errors),
          );
        }
      },
    }),
    [resolvedNamePath, latestRef, formStore],
  );

  useEffect(() => {
    if (!isBound || !formStore) return;

    // Restore value if a React StrictMode effect re-run removed a preserve=false field.
    const recovery = strictRecoveryRef.current;
    if (
      recovery &&
      resolvedNamePath &&
      matchNamePath(recovery.path, resolvedNamePath) &&
      recovery.hadValue &&
      !formStore.hasFieldValue(resolvedNamePath)
    ) {
      formStore.restoreFieldValue(resolvedNamePath, recovery.value);
    }
    strictRecoveryRef.current = null;

    const unregister = formStore.registerField(entity);
    return () => {
      const path = resolvedNamePath;
      const before =
        path &&
        !entity.isListField() &&
        !formStore.preservesField(entity) &&
        formStore.hasFieldValue(path)
          ? {
              path: [...path],
              hadValue: true,
              value: formStore.readValue(path),
            }
          : null;
      unregister();
      if (before && path && !formStore.hasFieldValue(path)) {
        strictRecoveryRef.current = before;
      }
    };
  }, [entity, isBound, formStore, resolvedNamePath]);

  useEffect(() => {
    if (!formStore || !isBound) return;
    if (compareStores) prevStoreRef.current = formStore.getObserverSnapshot();
    return formStore.observeField(entity, resolvedDependencies, observeAll);
  }, [
    formStore,
    isBound,
    entity,
    resolvedDependencies,
    compareStores,
    observeAll,
  ]);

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
    const message = help ?? (meta && formStore?.getFeedback(meta.name)?.[0]);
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
        <FieldControl key={resetKey} name={meta.name} valueChange={valueChange}>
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
                  <FieldControl
                    key={resetKey}
                    name={meta.name}
                    valueChange={valueChange}
                  >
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

  const valueRevision = formStore?.getValueRevision();
  // A metadata-only update can reuse the value already detached for this control.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the revision changes on writes to the owned store
  const currentVal = useMemo(
    () => resolvedNamePath && formStore?.readValue(resolvedNamePath),
    [formStore, resolvedNamePath, valueRevision],
  );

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
    control = {
      [valueProp]: currentVal,
      [triggerProp]: (...args: unknown[]) => {
        if (!formStore) return;
        const extracted = getValueFromEvent
          ? getValueFromEvent(...args)
          : defaultGetValueFromEvent(valueProp, ...args);
        const finalVal = normalize
          ? normalize(
              extracted,
              formStore.readValue(resolvedNamePath),
              formStore.getFieldsValue(true),
            )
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
          control[trig] = (event?: FocusEvent) => {
            // A composite field can move focus between its own inputs.
            if (
              trig === 'onBlur' &&
              event?.relatedTarget instanceof Node &&
              (
                event.currentTarget?.closest?.('[data-tao-control]') ??
                event.currentTarget
              )?.contains(event.relatedTarget)
            )
              return;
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
