import type { FormHTMLAttributes, ReactElement, ReactNode } from 'react';
import type { Options as ScrollIntoViewOptions } from '../../utils/scroll-into-view';

type BaseNamePath = string | number | boolean | (string | number | boolean)[];

/**
 * Deep field path derived from `Store` up to 5 levels, matching antd's
 * `NamePath<Values>` inference.
 */
export type DeepNamePath<
  // biome-ignore lint/suspicious/noExplicitAny: match upstream NamePath default generic
  Store = any,
  ParentNamePath extends unknown[] = [],
> = Store extends unknown ? MemberNamePath<Store, ParentNamePath> : never;

// A scalar alternative must not hide fields on the other members of a union.
type MemberNamePath<
  Store,
  ParentNamePath extends unknown[],
> = ParentNamePath['length'] extends 5
  ? never
  : true extends (Store extends BaseNamePath ? true : false)
    ? ParentNamePath['length'] extends 0
      ? Store | BaseNamePath
      : // biome-ignore lint/suspicious/noExplicitAny: match upstream array check
        Store extends any[]
        ? [...ParentNamePath, number]
        : never
    : // biome-ignore lint/suspicious/noExplicitAny: match upstream array check
      Store extends any[]
      ?
          | [...ParentNamePath, number]
          | DeepNamePath<Store[number], [...ParentNamePath, number]>
      : keyof Store extends never
        ? Store
        : {
            // biome-ignore lint/complexity/noBannedTypes: exclude methods from field paths
            [FieldKey in keyof Store]: Store[FieldKey] extends Function
              ? never
              :
                  | (ParentNamePath['length'] extends 0 ? FieldKey : never)
                  | [...ParentNamePath, FieldKey]
                  | DeepNamePath<
                      Required<Store>[FieldKey],
                      [...ParentNamePath, FieldKey]
                    >;
          }[keyof Store];

export type InternalNamePath = (string | number)[];
// biome-ignore lint/suspicious/noExplicitAny: preserve default generic for callers omitting Values
export type NamePath<T = any> = DeepNamePath<T>;
// biome-ignore lint/suspicious/noExplicitAny: dynamic form field values
export type StoreValue = any;
export type Store = Record<string, StoreValue>;

/** Minimal structural subset of Standard Schema v1 (Zod, Valibot, ArkType, etc.). */
export interface StandardSchemaV1<Input = unknown, Output = Input> {
  readonly '~standard': {
    readonly version: 1;
    readonly vendor: string;
    readonly validate: (value: unknown) =>
      | { readonly value: Output; readonly issues?: undefined }
      | {
          readonly issues: readonly {
            readonly message: string;
            readonly path?: readonly (
              | PropertyKey
              | { readonly key: PropertyKey }
            )[];
          }[];
        }
      | Promise<
          | { readonly value: Output; readonly issues?: undefined }
          | {
              readonly issues: readonly {
                readonly message: string;
                readonly path?: readonly (
                  | PropertyKey
                  | { readonly key: PropertyKey }
                )[];
              }[];
            }
        >;
  };
}

export interface Meta {
  touched: boolean;
  validating: boolean;
  errors: string[];
  warnings: string[];
  name: InternalNamePath;
  validated: boolean;
}

export interface InternalFieldData extends Meta {
  value: StoreValue;
}

// biome-ignore lint/suspicious/noExplicitAny: preserve default generic
export interface FieldData<Values = any>
  extends Partial<Omit<InternalFieldData, 'name'>> {
  name: NamePath<Values>;
}

export interface FieldError {
  name: InternalNamePath;
  errors: string[];
  warnings: string[];
}

export type RuleType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'method'
  | 'regexp'
  | 'integer'
  | 'float'
  | 'object'
  | 'enum'
  | 'date'
  | 'url'
  | 'hex'
  | 'email'
  | 'tel';

export type Validator = (
  rule: RuleObject,
  value: StoreValue,
  callback: (error?: string) => void,
  // biome-ignore lint/suspicious/noConfusingVoidType: callback validators return void while async validators return Promise
) => Promise<unknown> | void;

export type RuleRender = (form: FormInstance) => RuleObject;

export interface ValidatorRule {
  warningOnly?: boolean;
  message?: string | ReactElement;
  validator: Validator;
}

interface BaseRule {
  warningOnly?: boolean;
  enum?: StoreValue[];
  len?: number;
  max?: number;
  message?: string | ReactElement;
  min?: number;
  pattern?: RegExp;
  required?: boolean;
  transform?: (value: StoreValue) => StoreValue;
  type?: RuleType;
  whitespace?: boolean;
  /** Customize rule level `validateTrigger`. Must be subset of Field `validateTrigger`. */
  validateTrigger?: string | string[];
}

type AggregationRule = BaseRule & Partial<ValidatorRule>;

interface ArrayRule extends Omit<AggregationRule, 'type'> {
  type: 'array';
  defaultField?: RuleObject;
}

export type RuleObject = AggregationRule | ArrayRule;
export type Rule = RuleObject | RuleRender;

export interface RuleError {
  errors: string[];
  rule: RuleObject;
}

// biome-ignore lint/suspicious/noExplicitAny: preserve default generic
export interface ValidateErrorEntity<Values = any> {
  message: string;
  values: Values;
  errorFields: {
    name: InternalNamePath;
    errors: string[];
    warnings?: string[];
  }[];
  outOfDate: boolean;
}

export interface ValidateOptions {
  /** Validate only without updating UI or Field state. */
  validateOnly?: boolean;
  /** Recursively validate all fields whose path starts with the provided path. */
  recursive?: boolean;
  /** Validate only fields that have already been validated or touched. */
  dirty?: boolean;
}

// biome-ignore lint/suspicious/noExplicitAny: preserve default generic
export type ValidateFields<Values = any> = {
  (opt?: ValidateOptions): Promise<Values>;
  (nameList?: NamePath[], opt?: ValidateOptions): Promise<Values>;
};

// biome-ignore lint/suspicious/noExplicitAny: preserve default generic
export interface Callbacks<Values = any> {
  onValuesChange?: (changedValues: Partial<Values>, values: Values) => void;
  onFieldsChange?: (changedFields: FieldData[], allFields: FieldData[]) => void;
  onFinish?: (values: Values) => void;
  onFinishFailed?: (errorInfo: ValidateErrorEntity<Values>) => void;
}

export interface WatchOptions<Form extends FormInstance = FormInstance> {
  form?: Form;
  preserve?: boolean;
}

export type ValidateMessage = string | (() => string);

export interface ValidateMessages {
  default?: ValidateMessage;
  required?: ValidateMessage;
  enum?: ValidateMessage;
  whitespace?: ValidateMessage;
  date?: {
    format?: ValidateMessage;
    parse?: ValidateMessage;
    invalid?: ValidateMessage;
  };
  types?: {
    string?: ValidateMessage;
    method?: ValidateMessage;
    array?: ValidateMessage;
    object?: ValidateMessage;
    number?: ValidateMessage;
    date?: ValidateMessage;
    boolean?: ValidateMessage;
    integer?: ValidateMessage;
    float?: ValidateMessage;
    regexp?: ValidateMessage;
    email?: ValidateMessage;
    tel?: ValidateMessage;
    url?: ValidateMessage;
    hex?: ValidateMessage;
  };
  string?: {
    len?: ValidateMessage;
    min?: ValidateMessage;
    max?: ValidateMessage;
    range?: ValidateMessage;
  };
  number?: {
    len?: ValidateMessage;
    min?: ValidateMessage;
    max?: ValidateMessage;
    range?: ValidateMessage;
  };
  array?: {
    len?: ValidateMessage;
    min?: ValidateMessage;
    max?: ValidateMessage;
    range?: ValidateMessage;
  };
  pattern?: {
    mismatch?: ValidateMessage;
  };
}

export type RecursivePartial<T> = T extends
  | Date
  | RegExp
  | ((...args: never[]) => unknown)
  | Map<unknown, unknown>
  | Set<unknown>
  ? T
  : T extends (infer U)[]
    ? RecursivePartial<U>[]
    : T extends readonly (infer U)[]
      ? readonly RecursivePartial<U>[]
      : T extends object
        ? { [P in keyof T]?: RecursivePartial<T[P]> }
        : T;

export type FilterFunc = (meta: Meta | null) => boolean;

export interface GetFieldsValueConfig {
  /** @deprecated No longer has an effect. */
  strict?: boolean;
  filter?: FilterFunc;
}

export type FormScrollOptions = ScrollIntoViewOptions & { focus?: boolean };

// biome-ignore lint/suspicious/noExplicitAny: preserve default generic for Form.useForm()
export interface FormInstance<Values = any> {
  getFieldValue: (name: NamePath<Values>) => StoreValue;
  getFieldsValue: (() => Values) &
    // biome-ignore lint/suspicious/noExplicitAny: matches upstream overloaded signature
    ((nameList: NamePath<Values>[] | true, filterFunc?: FilterFunc) => any) &
    // biome-ignore lint/suspicious/noExplicitAny: matches upstream overloaded signature
    ((config: GetFieldsValueConfig) => any);
  getFieldError: (name: NamePath<Values>) => string[];
  getFieldsError: (nameList?: NamePath<Values>[]) => FieldError[];
  getFieldWarning: (name: NamePath<Values>) => string[];
  isFieldsTouched: ((
    nameList?: NamePath<Values>[],
    allFieldsTouched?: boolean,
  ) => boolean) &
    ((allFieldsTouched?: boolean) => boolean);
  isFieldTouched: (name: NamePath<Values>) => boolean;
  isFieldValidating: (name: NamePath<Values>) => boolean;
  isFieldsValidating: (nameList?: NamePath<Values>[]) => boolean;
  resetFields: (fields?: NamePath<Values>[]) => void;
  setFields: (fields: FieldData<Values>[]) => void;
  setFieldValue: (name: NamePath<Values>, value: StoreValue) => void;
  setFieldsValue: (values: RecursivePartial<Values> | Partial<Values>) => void;
  validateFields: ValidateFields<Values>;
  submit: () => void;
  /** Scroll a mounted field into view; optionally focus its control. */
  scrollToField: (name: NamePath<Values>, options?: FormScrollOptions) => void;
}

// biome-ignore lint/suspicious/noExplicitAny: preserve default generic
export type FormRef<Values = any> = FormInstance<Values> & {
  nativeElement?: HTMLElement;
};

export interface ListField {
  name: number;
  key: number;
  isListField: boolean;
}

export interface ListOperations {
  add: (defaultValue?: StoreValue, index?: number) => void;
  remove: (index: number | number[]) => void;
  move: (from: number, to: number) => void;
}

// biome-ignore lint/suspicious/noExplicitAny: preserve default generic
export interface ListProps<Values = any> {
  name: NamePath<Values>;
  rules?: Rule[];
  validateTrigger?: string | string[] | false;
  initialValue?: StoreValue[];
  children?: (
    fields: ListField[],
    operations: ListOperations,
    meta: Meta,
  ) => ReactNode;
  /** @private Internal flag set for nested list items. */
  isListField?: boolean;
}

export type Forms = Record<string, FormInstance>;

export interface FormChangeInfo {
  changedFields: FieldData[];
  forms: Forms;
}

export interface FormFinishInfo {
  values: Store;
  forms: Forms;
}

export interface FormProviderProps {
  validateMessages?: ValidateMessages;
  onFormChange?: (name: string, info: FormChangeInfo) => void;
  onFormFinish?: (name: string, info: FormFinishInfo) => void;
  children?: ReactNode;
}

export interface FormContextProps extends FormProviderProps {
  triggerFormChange?: (name: string, changedFields: FieldData[]) => void;
  triggerFormFinish?: (name: string, values: Store) => void;
  registerForm: (name: string, form: FormInstance) => void;
  unregisterForm: (name: string) => void;
}

export type BaseFormHTMLProps = Omit<
  FormHTMLAttributes<HTMLFormElement>,
  'onSubmit' | 'children'
>;

export interface FieldTarget {
  id: string;
  instance: unknown;
}

export type FieldRegistry = Map<string, Set<FieldTarget>>;
