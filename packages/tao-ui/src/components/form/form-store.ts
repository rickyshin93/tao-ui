import { getDOM, isEqual } from '../../utils/rc-compat';
import { scrollIntoView } from '../../utils/scroll-into-view';
import type {
  Callbacks,
  FieldData,
  FieldError,
  FieldRegistry,
  FilterFunc,
  FormInstance,
  FormScrollOptions,
  GetFieldsValueConfig,
  InternalNamePath,
  ListField,
  Meta,
  NamePath,
  Rule,
  RuleObject,
  StandardSchemaV1,
  Store,
  StoreValue,
  ValidateErrorEntity,
  ValidateMessages,
  ValidateOptions,
  WatchCallBack,
} from './form-types';
import {
  cloneStore,
  collectChangedPaths,
  getByPath,
  hasPath,
  isPlainObject,
  matchNamePath,
  mergeValues,
  namePathKey,
  removeByPath,
  setByPath,
  startsWithPath,
  toNamePath,
} from './path-utils';
import {
  DEFAULT_VALIDATE_MESSAGES,
  validateFieldRules,
} from './validate-rules';

const VALIDATION_STATE_KEYS = [
  'errors',
  'warnings',
  'touched',
  'validating',
] as const;

export type NotifyInfo =
  | { type: 'valueUpdate'; source: 'internal' | 'external' }
  | { type: 'validateFinish' }
  | { type: 'reset' }
  | { type: 'remove' }
  | { type: 'setField'; data: FieldData }
  | { type: 'dependenciesUpdate'; relatedFields: InternalNamePath[] }
  | { type: 'listUpdate' };

export interface FieldEntity {
  getNamePath: () => InternalNamePath;
  getRules: () => Rule[];
  getSchema?: () => StandardSchemaV1 | undefined;
  getDependencies: () => InternalNamePath[];
  getValidateTrigger: () => string | string[] | false | undefined;
  getValidateFirst: () => boolean | 'parallel' | undefined;
  getMessageVariables: () => Record<string, string> | undefined;
  getInitialValue: () => unknown;
  hasInitialValue: () => boolean;
  isListField: () => boolean;
  isList: () => boolean;
  isPreserve: () => boolean;
  onStoreChange: (
    store: Store,
    namePathList: InternalNamePath[] | null,
    info: NotifyInfo,
  ) => void;
  onMetaChange?: (meta: Meta & { destroy?: boolean }) => void;
}

interface InternalFieldMeta {
  touched: boolean;
  validating: boolean;
  validated: boolean;
  errors: string[];
  warnings: string[];
  validateSeq: number;
}

interface ListState {
  nextKey: number;
  keys: number[];
}

interface WatchEntry {
  callback: WatchCallBack;
}

function createEmptyMeta(): InternalFieldMeta {
  return {
    touched: false,
    validating: false,
    validated: false,
    errors: [],
    warnings: [],
    validateSeq: 0,
  };
}

export class FormStore<Values = Store> {
  private store: Store = {};
  private initialValues: Store = {};
  private fields = new Set<FieldEntity>();
  private metaMap = new Map<string, InternalFieldMeta>();
  private listStates = new Map<string, ListState>();
  private watchCallbacks = new Set<WatchEntry>();
  private storeListeners = new Set<() => void>();
  private revision = 0;
  private callbacks: Callbacks<Values> = {};
  private validateMessages: ValidateMessages | undefined;
  private preserve = true;
  private formName: string | undefined;
  private onProviderChange:
    | ((name: string, changedFields: FieldData[]) => void)
    | undefined;
  private onProviderFinish: ((name: string, values: Store) => void) | undefined;
  readonly fieldRegistry: FieldRegistry = new Map();
  private lastSubmittedValues: Store | null = null;
  readonly instance: FormInstance<Values>;

  constructor() {
    this.instance = this.buildInstance();
  }

  private buildInstance(): FormInstance<Values> {
    return {
      getFieldValue: (name) => this.getFieldValue(name),
      getFieldsValue: ((arg1?: unknown, arg2?: unknown) =>
        this.getFieldsValue(
          arg1,
          arg2,
        )) as FormInstance<Values>['getFieldsValue'],
      getFieldError: (name) => this.getFieldError(name),
      getFieldsError: (nameList) => this.getFieldsError(nameList),
      getFieldWarning: (name) => this.getFieldWarning(name),
      isFieldsTouched: ((arg1?: unknown, arg2?: unknown) =>
        this.isFieldsTouched(
          arg1,
          arg2,
        )) as FormInstance<Values>['isFieldsTouched'],
      isFieldTouched: (name) => this.isFieldTouched(name),
      isFieldValidating: (name) => this.isFieldValidating(name),
      isFieldsValidating: (nameList) => this.isFieldsValidating(nameList),
      resetFields: (fields) => this.resetFields(fields),
      setFields: (fields) => this.setFields(fields),
      setFieldValue: (name, value) => this.setFieldValue(name, value),
      setFieldsValue: (values) => this.setFieldsValue(values),
      validateFields: ((arg1?: unknown, arg2?: unknown) =>
        this.validateFields(
          arg1 as NamePath[] | ValidateOptions | undefined,
          arg2 as ValidateOptions | undefined,
        )) as FormInstance<Values>['validateFields'],
      submit: () => this.submit(),
      scrollToField: (name, options) => this.scrollToField(name, options),
    };
  }

  getSnapshot = () => this.revision;

  subscribe = (listener: () => void) => {
    this.storeListeners.add(listener);
    return () => {
      this.storeListeners.delete(listener);
    };
  };

  private bumpRevision() {
    this.revision += 1;
    for (const listener of this.storeListeners) {
      listener();
    }
  }

  private getOrCreateMeta(path: InternalNamePath): InternalFieldMeta {
    const key = namePathKey(path);
    let meta = this.metaMap.get(key);
    if (!meta) {
      meta = createEmptyMeta();
      this.metaMap.set(key, meta);
    }
    return meta;
  }

  getMeta(path: InternalNamePath): Meta {
    const meta = this.metaMap.get(namePathKey(path));
    return {
      touched: meta?.touched ?? false,
      validating: meta?.validating ?? false,
      validated: meta?.validated ?? false,
      errors: meta ? [...meta.errors] : [],
      warnings: meta ? [...meta.warnings] : [],
      name: [...path],
    };
  }

  setCallbacks(callbacks: Callbacks<Values>) {
    this.callbacks = callbacks;
  }

  setValidateMessages(messages?: ValidateMessages) {
    this.validateMessages = messages;
  }

  setPreserve(preserve?: boolean) {
    this.preserve = preserve ?? true;
  }

  setProviderBridge(options: {
    formName?: string;
    onProviderChange?: (name: string, changedFields: FieldData[]) => void;
    onProviderFinish?: (name: string, values: Store) => void;
  }) {
    this.formName = options.formName;
    this.onProviderChange = options.onProviderChange;
    this.onProviderFinish = options.onProviderFinish;
  }

  setInitialValues(values: Store | undefined, init: boolean) {
    this.initialValues = cloneStore(values ?? {});
    if (init) {
      this.store = mergeValues(cloneStore(this.initialValues), this.store);
      this.notifyWatch([]);
      this.bumpRevision();
    }
  }

  destroyForm(clearOnDestroy?: boolean) {
    if (clearOnDestroy) {
      this.store = {};
      this.metaMap.clear();
      this.listStates.clear();
    }
  }

  getInitialValue(path: InternalNamePath): StoreValue {
    const fromForm = getByPath(this.initialValues, path);
    if (fromForm !== undefined) return cloneStore(fromForm);
    for (const entity of this.fields) {
      if (
        matchNamePath(entity.getNamePath(), path) &&
        entity.hasInitialValue()
      ) {
        return cloneStore(entity.getInitialValue());
      }
    }
    return undefined;
  }

  initEntityValue(entity: FieldEntity) {
    const path = entity.getNamePath();
    if (path.length === 0) return;
    if (entity.hasInitialValue() && !hasPath(this.store, path)) {
      const initVal = cloneStore(entity.getInitialValue());
      if (initVal !== undefined) {
        this.store = setByPath(this.store, path, initVal);
      }
    }
  }

  /** Silent initial seed during first render when path is not yet present in store. */
  ensureInitialValue(path: InternalNamePath, value: unknown) {
    if (path.length === 0 || value === undefined) return;
    if (!hasPath(this.store, path)) {
      this.store = setByPath(this.store, path, cloneStore(value));
    }
  }

  registerField(entity: FieldEntity): () => void {
    this.fields.add(entity);
    this.initEntityValue(entity);
    return () => {
      this.fields.delete(entity);
      const currentPath = entity.getNamePath();
      if (currentPath.length === 0) return;
      const entityPreserve = entity.isPreserve();
      const shouldPreserve = entityPreserve && this.preserve;
      if (!shouldPreserve && !entity.isListField()) {
        const stillRegistered = this.hasRegisteredField(currentPath);
        if (!stillRegistered) {
          this.store = removeByPath(this.store, currentPath);
          this.metaMap.delete(namePathKey(currentPath));
          this.notifyWatch([currentPath]);
          this.bumpRevision();
        }
      }
      entity.onMetaChange?.({ ...this.getMeta(currentPath), destroy: true });
    };
  }

  private hasRegisteredField(path: InternalNamePath): boolean {
    for (const entity of this.fields) {
      if (matchNamePath(entity.getNamePath(), path)) return true;
    }
    return false;
  }

  registerWatch(callback: WatchCallBack): () => void {
    const entry: WatchEntry = { callback };
    this.watchCallbacks.add(entry);
    return () => {
      this.watchCallbacks.delete(entry);
    };
  }

  private notifyWatch(namePathList: InternalNamePath[]) {
    if (this.watchCallbacks.size === 0) return;
    const allValues = cloneStore(this.store);
    const formValues = this.getFieldsValue();
    for (const entry of this.watchCallbacks) {
      entry.callback(formValues, allValues, namePathList);
    }
  }

  private notifyFields(
    namePathList: InternalNamePath[] | null,
    info: NotifyInfo,
  ) {
    const snapshot = cloneStore(this.store);
    for (const entity of this.fields) {
      entity.onStoreChange(snapshot, namePathList, info);
    }
    this.bumpRevision();
  }

  private getNamedFieldEntities(): FieldEntity[] {
    const list: FieldEntity[] = [];
    for (const entity of this.fields) {
      if (entity.getNamePath().length > 0) list.push(entity);
    }
    return list;
  }

  private findEntities(
    nameList?: NamePath[],
    recursive = false,
  ): FieldEntity[] {
    const entities = this.getNamedFieldEntities();
    if (!nameList) return entities;
    const targets = nameList.map((name) => toNamePath(name));
    return entities.filter((entity) => {
      const path = entity.getNamePath();
      return targets.some((target) =>
        recursive ? startsWithPath(path, target) : matchNamePath(path, target),
      );
    });
  }

  getFieldValue(name: NamePath<Values>): StoreValue {
    return getByPath(this.store, toNamePath(name));
  }

  getFieldsValue(arg1?: unknown, arg2?: unknown): StoreValue {
    let nameList: NamePath[] | true | undefined;
    let filterFunc: FilterFunc | undefined;

    if (arg1 === true || Array.isArray(arg1)) {
      nameList = arg1 as NamePath[] | true;
      filterFunc =
        typeof arg2 === 'function' ? (arg2 as FilterFunc) : undefined;
    } else if (isPlainObject(arg1)) {
      const config = arg1 as GetFieldsValueConfig;
      filterFunc = config.filter;
    }

    if (nameList === true && !filterFunc) {
      return cloneStore(this.store);
    }

    const entities =
      nameList === true
        ? this.getNamedFieldEntities()
        : this.findEntities(nameList);
    const paths: InternalNamePath[] = [];
    const listPaths: InternalNamePath[] = [];

    for (const entity of entities) {
      const path = entity.getNamePath();
      if (entity.isList()) {
        listPaths.push(path);
        continue;
      }
      if (!filterFunc || filterFunc(this.getMeta(path))) {
        paths.push(path);
      }
    }

    // If explicit nameList was passed and some paths aren't currently mounted,
    // still read them from store (when no filterFunc excludes them).
    if (Array.isArray(nameList) && !filterFunc) {
      for (const raw of nameList) {
        const path = toNamePath(raw);
        if (!paths.some((p) => matchNamePath(p, path))) {
          paths.push(path);
        }
      }
    }

    let out: Store = {};
    if (nameList === true && filterFunc) {
      for (const path of paths) {
        if (hasPath(this.store, path)) {
          out = setByPath(out, path, cloneStore(getByPath(this.store, path)));
        }
      }
      return out;
    }

    for (const path of paths) {
      if (hasPath(this.store, path)) {
        out = setByPath(out, path, cloneStore(getByPath(this.store, path)));
      }
    }
    for (const listPath of listPaths) {
      if (getByPath(out, listPath) === undefined) {
        const listVal = getByPath(this.store, listPath);
        out = setByPath(
          out,
          listPath,
          Array.isArray(listVal) ? cloneStore(listVal) : [],
        );
      }
    }
    return out;
  }

  getFieldsError(nameList?: NamePath<Values>[]): FieldError[] {
    if (!nameList) {
      return this.getNamedFieldEntities().map((entity) => {
        const path = entity.getNamePath();
        const meta = this.getMeta(path);
        return {
          name: path,
          errors: meta.errors,
          warnings: meta.warnings,
        };
      });
    }
    return nameList.map((raw) => {
      const path = toNamePath(raw);
      const meta = this.getMeta(path);
      return {
        name: path,
        errors: meta.errors,
        warnings: meta.warnings,
      };
    });
  }

  getFieldError(name: NamePath<Values>): string[] {
    return this.getMeta(toNamePath(name)).errors;
  }

  getFieldWarning(name: NamePath<Values>): string[] {
    return this.getMeta(toNamePath(name)).warnings;
  }

  isFieldTouched(name: NamePath<Values>): boolean {
    return this.getMeta(toNamePath(name)).touched;
  }

  isFieldsTouched(arg1?: unknown, arg2?: unknown): boolean {
    let nameList: NamePath[] | undefined;
    let allFieldsTouched = false;

    if (Array.isArray(arg1)) {
      nameList = arg1 as NamePath[];
      allFieldsTouched = Boolean(arg2);
    } else if (typeof arg1 === 'boolean') {
      allFieldsTouched = arg1;
    }

    const entities = this.findEntities(nameList);
    if (entities.length === 0) return false;
    return allFieldsTouched
      ? entities.every((e) => this.getMeta(e.getNamePath()).touched)
      : entities.some((e) => this.getMeta(e.getNamePath()).touched);
  }

  isFieldValidating(name: NamePath<Values>): boolean {
    return this.getMeta(toNamePath(name)).validating;
  }

  isFieldsValidating(nameList?: NamePath<Values>[]): boolean {
    const entities = this.findEntities(nameList);
    return entities.some((e) => this.getMeta(e.getNamePath()).validating);
  }

  private emitFieldsChange(paths: InternalNamePath[]) {
    if (!this.callbacks.onFieldsChange && !this.onProviderChange) return;
    const allFields: FieldData[] = this.getNamedFieldEntities().map(
      (entity) => {
        const path = entity.getNamePath();
        return {
          ...this.getMeta(path),
          value: getByPath(this.store, path),
        };
      },
    );
    const changedFields: FieldData[] = paths.map((path) => ({
      ...this.getMeta(path),
      value: getByPath(this.store, path),
    }));
    this.callbacks.onFieldsChange?.(changedFields, allFields);
    if (this.formName && this.onProviderChange) {
      this.onProviderChange(this.formName, changedFields);
    }
  }

  private emitMetaChanges(paths: InternalNamePath[]) {
    for (const entity of this.fields) {
      const path = entity.getNamePath();
      if (paths.some((p) => matchNamePath(p, path))) {
        entity.onMetaChange?.(this.getMeta(path));
      }
    }
  }

  private resolveEntityRules(entity: FieldEntity): RuleObject[] {
    return entity
      .getRules()
      .map((rule) => (typeof rule === 'function' ? rule(this.instance) : rule));
  }

  /** Trigger validation for all mounted fields that list any of `changedPaths` in `dependencies`. */
  private triggerDependentFields(changedPaths: InternalNamePath[]) {
    const dependents: FieldEntity[] = [];
    for (const entity of this.fields) {
      const deps = entity.getDependencies();
      if (!deps.length) continue;
      if (
        deps.some((dep) =>
          changedPaths.some(
            (changed) =>
              startsWithPath(changed, dep) || matchNamePath(changed, dep),
          ),
        )
      ) {
        dependents.push(entity);
      }
    }
    if (!dependents.length) return;

    const dependentPaths = dependents.map((e) => e.getNamePath());
    this.notifyFields(dependentPaths, {
      type: 'dependenciesUpdate',
      relatedFields: dependentPaths,
    });

    for (const entity of dependents) {
      const path = entity.getNamePath();
      const meta = this.getMeta(path);
      if (meta.touched || meta.validated || meta.errors.length > 0) {
        void this.validateSingleEntity(entity);
      }
    }
  }

  /** Internal user-driven value collection from a Form.Item control. */
  dispatchValueChange(
    namePath: InternalNamePath,
    value: unknown,
    options?: { validate?: boolean; triggerName?: string },
  ) {
    const prevValue = getByPath(this.store, namePath);
    this.store = setByPath(this.store, namePath, value);

    const meta = this.getOrCreateMeta(namePath);
    meta.touched = true;
    meta.validateSeq += 1;

    const changedValues = setByPath({}, namePath, value);
    const allValues = this.getFieldsValue() as Values;

    this.notifyFields([namePath], {
      type: 'valueUpdate',
      source: 'internal',
    });
    this.notifyWatch([namePath]);

    if (!isEqual(prevValue, value)) {
      this.callbacks.onValuesChange?.(
        changedValues as Partial<Values>,
        allValues,
      );
    }

    if (options?.validate !== false) {
      void this.validateMatchingTrigger(
        namePath,
        options?.triggerName ?? 'onChange',
      );
    }

    this.triggerDependentFields([namePath]);
    this.emitFieldsChange([namePath]);
  }

  async validateMatchingTrigger(
    namePath: InternalNamePath,
    triggerName: string,
  ): Promise<void> {
    const targets = this.findEntities([namePath]).filter((entity) => {
      const fieldTrigger = entity.getValidateTrigger();
      if (fieldTrigger === false) return false;
      const triggers =
        fieldTrigger === undefined
          ? ['onChange']
          : Array.isArray(fieldTrigger)
            ? fieldTrigger
            : [fieldTrigger];
      return triggers.includes(triggerName);
    });
    await Promise.all(
      targets.map((entity) => this.validateSingleEntity(entity, triggerName)),
    );
  }

  private async validateSingleEntity(
    entity: FieldEntity,
    triggerName?: string,
  ): Promise<{ name: InternalNamePath; errors: string[]; warnings: string[] }> {
    const path = entity.getNamePath();
    const meta = this.getOrCreateMeta(path);
    const seq = ++meta.validateSeq;

    let rules = this.resolveEntityRules(entity);
    if (triggerName) {
      rules = rules.filter((rule) => {
        if (!rule.validateTrigger) return true;
        const allowed = Array.isArray(rule.validateTrigger)
          ? rule.validateTrigger
          : [rule.validateTrigger];
        return allowed.includes(triggerName);
      });
    }
    const schema = entity.getSchema?.();

    if (rules.length === 0 && !schema) {
      meta.validating = false;
      meta.validated = true;
      meta.errors = [];
      meta.warnings = [];
      this.emitMetaChanges([path]);
      this.notifyFields([path], { type: 'validateFinish' });
      return { name: path, errors: [], warnings: [] };
    }

    meta.validating = true;
    this.emitMetaChanges([path]);

    const value = getByPath(this.store, path);
    const messages = this.validateMessages ?? DEFAULT_VALIDATE_MESSAGES;
    const { errors, warnings } = await validateFieldRules({
      namePath: path,
      value,
      rules,
      messages,
      validateFirst: entity.getValidateFirst(),
      messageVariables: entity.getMessageVariables(),
      schema,
    });

    // Discard stale out-of-order async results.
    if (meta.validateSeq !== seq) {
      return {
        name: path,
        errors: [...meta.errors],
        warnings: [...meta.warnings],
      };
    }

    meta.validating = false;
    meta.validated = true;
    meta.errors = errors;
    meta.warnings = warnings;
    this.emitMetaChanges([path]);
    this.notifyFields([path], { type: 'validateFinish' });
    return { name: path, errors, warnings };
  }

  setFieldValue(name: NamePath<Values>, value: StoreValue) {
    const path = toNamePath(name);
    this.store = setByPath(this.store, path, value);
    this.notifyFields([path], { type: 'valueUpdate', source: 'external' });
    this.notifyWatch([path]);
    this.triggerDependentFields([path]);
  }

  setFieldsValue(values: unknown) {
    if (!isPlainObject(values)) return;
    this.store = mergeValues(this.store, values);
    const paths = collectChangedPaths(values);
    this.notifyFields(paths.length ? paths : null, {
      type: 'valueUpdate',
      source: 'external',
    });
    this.notifyWatch(paths);
    if (paths.length) {
      this.triggerDependentFields(paths);
    }
  }

  setFields(fields: FieldData<Values>[], emitChange = true) {
    const touchedPaths: InternalNamePath[] = [];
    for (const field of fields) {
      const path = toNamePath(field.name);
      touchedPaths.push(path);
      const prevValue = getByPath(this.store, path);
      const meta = this.getOrCreateMeta(path);

      // Clear stale errors/warnings when a value-only write changes the value,
      // unless the caller explicitly supplies validation state.
      const isValueOnlyWrite =
        'value' in field &&
        VALIDATION_STATE_KEYS.every((key) => !(key in field)) &&
        !isEqual(field.value, prevValue);
      if (isValueOnlyWrite) {
        meta.errors = [];
        meta.warnings = [];
        meta.validateSeq += 1;
      }

      if ('value' in field) {
        this.store = setByPath(this.store, path, field.value);
      }
      if ('touched' in field && field.touched !== undefined) {
        meta.touched = field.touched;
      }
      if ('validating' in field && field.validating !== undefined) {
        meta.validating = field.validating;
      }
      if ('validated' in field && field.validated !== undefined) {
        meta.validated = field.validated;
      }
      if ('errors' in field) {
        meta.errors = field.errors ? [...field.errors] : [];
        meta.validateSeq += 1;
      }
      if ('warnings' in field) {
        meta.warnings = field.warnings ? [...field.warnings] : [];
      }
      if (emitChange) {
        this.notifyFields([path], { type: 'setField', data: field });
      }
    }
    if (!emitChange) {
      this.notifyFields(touchedPaths.length ? touchedPaths : null, {
        type: 'valueUpdate',
        source: 'external',
      });
    }
    this.emitMetaChanges(touchedPaths);
    this.notifyWatch(touchedPaths);
    if (emitChange && touchedPaths.length) {
      this.emitFieldsChange(touchedPaths);
    }
  }

  resetFields(nameList?: NamePath<Values>[]) {
    if (!nameList) {
      this.store = cloneStore(this.initialValues);
      this.metaMap.clear();
      this.listStates.clear();
      for (const entity of this.fields) {
        const path = entity.getNamePath();
        if (entity.isList()) {
          const val = getByPath(this.store, path);
          this.syncListKeys(path, Array.isArray(val) ? val.length : 0);
          continue;
        }
        if (entity.hasInitialValue() && !hasPath(this.store, path)) {
          const initVal = cloneStore(entity.getInitialValue());
          if (initVal !== undefined) {
            this.store = setByPath(this.store, path, initVal);
          }
        }
      }
      this.emitMetaChanges(
        this.getNamedFieldEntities().map((e) => e.getNamePath()),
      );
      this.notifyFields(null, { type: 'reset' });
      this.notifyWatch([]);
      return;
    }

    const paths = nameList.map((n) => toNamePath(n));
    for (const path of paths) {
      this.metaMap.delete(namePathKey(path));
      const initVal = this.getInitialValue(path);
      if (initVal !== undefined) {
        this.store = setByPath(this.store, path, initVal);
      } else {
        this.store = removeByPath(this.store, path);
      }
    }
    this.emitMetaChanges(paths);
    this.notifyFields(paths, { type: 'reset' });
    this.notifyWatch(paths);
  }

  async validateFields(
    arg1?: NamePath[] | ValidateOptions,
    arg2?: ValidateOptions,
  ): Promise<Values> {
    let nameList: NamePath[] | undefined;
    let options: ValidateOptions = {};

    if (Array.isArray(arg1)) {
      nameList = arg1;
      options = arg2 ?? {};
    } else if (isPlainObject(arg1)) {
      options = arg1 as ValidateOptions;
    }

    let targets = this.findEntities(nameList, Boolean(options.recursive));
    if (options.dirty) {
      targets = targets.filter((entity) => {
        const meta = this.getMeta(entity.getNamePath());
        return meta.touched || meta.validated;
      });
    }

    const messages = this.validateMessages ?? DEFAULT_VALIDATE_MESSAGES;

    if (options.validateOnly) {
      const results = await Promise.all(
        targets.map(async (entity) => {
          const path = entity.getNamePath();
          const rules = this.resolveEntityRules(entity);
          const schema = entity.getSchema?.();
          const { errors } = await validateFieldRules({
            namePath: path,
            value: getByPath(this.store, path),
            rules,
            messages,
            validateFirst: entity.getValidateFirst(),
            messageVariables: entity.getMessageVariables(),
            schema,
          });
          return { name: path, errors };
        }),
      );
      const errorFields = results.filter((r) => r.errors.length > 0);
      const values = this.getFieldsValue(nameList) as Values;
      if (errorFields.length > 0) {
        throw {
          message: errorFields[0]?.errors[0] ?? 'Validation failed',
          values,
          errorFields,
          outOfDate: false,
        } satisfies ValidateErrorEntity<Values>;
      }
      return values;
    }

    const results = await Promise.all(
      targets.map((entity) => this.validateSingleEntity(entity)),
    );
    const errorFields = results.filter((r) => r.errors.length > 0);
    const values = (
      nameList ? this.getFieldsValue(nameList) : this.getFieldsValue()
    ) as Values;

    this.emitFieldsChange(targets.map((t) => t.getNamePath()));

    if (errorFields.length > 0) {
      const outOfDate = targets.some((t) => {
        const path = t.getNamePath();
        return this.getMeta(path).validating;
      });
      throw {
        message: errorFields[0]?.errors[0] ?? 'Validation failed',
        values,
        errorFields,
        outOfDate,
      } satisfies ValidateErrorEntity<Values>;
    }

    return values;
  }

  submit() {
    void this.validateFields()
      .then((values) => {
        this.lastSubmittedValues = values as Store;
        this.callbacks.onFinish?.(values);
        if (this.formName && this.onProviderFinish) {
          this.onProviderFinish(this.formName, values as Store);
        }
      })
      .catch((errorInfo: ValidateErrorEntity<Values>) => {
        this.callbacks.onFinishFailed?.(errorInfo);
      });
  }

  getLastSubmittedValues() {
    return this.lastSubmittedValues;
  }

  scrollToField(name: NamePath<Values>, options: FormScrollOptions = {}) {
    const targets = this.fieldRegistry.get(namePathKey(toNamePath(name)));
    const target = targets && Array.from(targets).at(-1);
    if (!target) return;
    const node = getDOM(target.instance) ?? document.getElementById(target.id);
    if (!node) return;
    const { focus, ...scrollOptions } = options;
    scrollIntoView(node, {
      scrollMode: 'if-needed',
      block: 'nearest',
      ...scrollOptions,
    });
    if (focus) {
      const control = target.instance as {
        focus?: (options?: FocusOptions) => void;
      } | null;
      if (typeof control?.focus === 'function') {
        control.focus({ preventScroll: true });
      } else {
        node.focus({ preventScroll: true });
      }
    }
  }

  // ---- Form.List state management ----

  private syncListKeys(path: InternalNamePath, count: number): ListState {
    const key = namePathKey(path);
    let state = this.listStates.get(key);
    if (!state) {
      state = { nextKey: 0, keys: [] };
      this.listStates.set(key, state);
    }
    while (state.keys.length < count) {
      state.keys.push(state.nextKey++);
    }
    if (state.keys.length > count) {
      state.keys.length = count;
    }
    return state;
  }

  getListFields(path: InternalNamePath): ListField[] {
    const raw = getByPath(this.store, path);
    const len = Array.isArray(raw) ? raw.length : 0;
    const state = this.syncListKeys(path, len);
    return state.keys.map((key, index) => ({
      name: index,
      key,
      isListField: true,
    }));
  }

  private shiftListMetas(
    listPath: InternalNamePath,
    remap: (oldIndex: number) => number | null,
  ) {
    const prefixLen = listPath.length;
    const nextEntries = new Map<string, InternalFieldMeta>();
    const toDelete: string[] = [];

    for (const [key, meta] of this.metaMap.entries()) {
      const parsed = JSON.parse(key) as InternalNamePath;
      if (
        parsed.length > prefixLen &&
        startsWithPath(parsed, listPath) &&
        typeof parsed[prefixLen] === 'number'
      ) {
        toDelete.push(key);
        const mapped = remap(parsed[prefixLen] as number);
        if (mapped !== null) {
          const updated = [...parsed];
          updated[prefixLen] = mapped;
          nextEntries.set(namePathKey(updated), meta);
        }
      }
    }

    for (const key of toDelete) this.metaMap.delete(key);
    for (const [key, meta] of nextEntries) this.metaMap.set(key, meta);
  }

  listAdd(
    listPath: InternalNamePath,
    defaultValue?: StoreValue,
    insertIndex?: number,
  ) {
    const current = getByPath(this.store, listPath);
    const list = Array.isArray(current) ? [...current] : [];
    const state = this.syncListKeys(listPath, list.length);
    const idx =
      insertIndex !== undefined &&
      insertIndex >= 0 &&
      insertIndex <= list.length
        ? insertIndex
        : list.length;

    const newKey = state.nextKey++;
    list.splice(idx, 0, cloneStore(defaultValue));
    state.keys.splice(idx, 0, newKey);

    if (idx < list.length - 1) {
      this.shiftListMetas(listPath, (old) => (old >= idx ? old + 1 : old));
    }

    this.store = setByPath(this.store, listPath, list);
    this.notifyFields([listPath], { type: 'listUpdate' });
    this.notifyWatch([listPath]);
    this.callbacks.onValuesChange?.(
      setByPath({}, listPath, cloneStore(list)) as Partial<Values>,
      this.getFieldsValue() as Values,
    );
    void this.validateMatchingTrigger(listPath, 'onChange');
  }

  listRemove(listPath: InternalNamePath, index: number | number[]) {
    const current = getByPath(this.store, listPath);
    const list = Array.isArray(current) ? [...current] : [];
    const state = this.syncListKeys(listPath, list.length);

    const removeSet = new Set(Array.isArray(index) ? index : [index]);
    const validIndices = [...removeSet].filter(
      (i) => i >= 0 && i < list.length,
    );
    if (validIndices.length === 0) return;

    const indexMap = new Map<number, number>();
    const nextList: unknown[] = [];
    const nextKeys: number[] = [];
    for (let i = 0; i < list.length; i++) {
      if (!removeSet.has(i)) {
        indexMap.set(i, nextList.length);
        nextList.push(list[i]);
        nextKeys.push(state.keys[i]);
      }
    }

    state.keys = nextKeys;
    this.shiftListMetas(listPath, (old) => indexMap.get(old) ?? null);

    this.store = setByPath(this.store, listPath, nextList);
    this.notifyFields([listPath], { type: 'listUpdate' });
    this.notifyWatch([listPath]);
    this.callbacks.onValuesChange?.(
      setByPath({}, listPath, cloneStore(nextList)) as Partial<Values>,
      this.getFieldsValue() as Values,
    );
    void this.validateMatchingTrigger(listPath, 'onChange');
  }

  listMove(listPath: InternalNamePath, from: number, to: number) {
    if (from === to) return;
    const current = getByPath(this.store, listPath);
    const list = Array.isArray(current) ? [...current] : [];
    if (from < 0 || from >= list.length || to < 0 || to >= list.length) return;
    const state = this.syncListKeys(listPath, list.length);

    const [movedItem] = list.splice(from, 1);
    list.splice(to, 0, movedItem);
    const [movedKey] = state.keys.splice(from, 1);
    state.keys.splice(to, 0, movedKey);

    this.shiftListMetas(listPath, (old) => {
      if (old === from) return to;
      if (from < to && old > from && old <= to) return old - 1;
      if (to < from && old >= to && old < from) return old + 1;
      return old;
    });

    this.store = setByPath(this.store, listPath, list);
    this.notifyFields([listPath], { type: 'listUpdate' });
    this.notifyWatch([listPath]);
    this.callbacks.onValuesChange?.(
      setByPath({}, listPath, cloneStore(list)) as Partial<Values>,
      this.getFieldsValue() as Values,
    );
  }
}
