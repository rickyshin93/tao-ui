import { getDOM, isEqual } from '../../utils/rc-compat';
import { scrollIntoView } from '../../utils/scroll-into-view';
import { FieldMetaMap } from './field-meta';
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
} from './form-types';
import { PathIndex } from './path-index';
import {
  cloneStore,
  getByPath,
  hasPath,
  isPlainObject,
  mergeValues,
  namePathKey,
  removeByPath,
  sameFieldValue,
  setByPath,
  startsWithPath,
  toNamePath,
} from './path-utils';
import {
  DEFAULT_VALIDATE_MESSAGES,
  messageText,
  type RuleMessage,
  validateFieldRules,
} from './validate-rules';

const MISSING_VALUE = Symbol('missing form value');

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
  | { type: 'setField' }
  | { type: 'dependenciesUpdate'; relatedFields: InternalNamePath[] }
  | { type: 'listUpdate'; path: InternalNamePath };

type WatchListener = (paths: InternalNamePath[]) => void;

export interface FieldEntity {
  getNamePath: () => InternalNamePath;
  getRules: () => Rule[];
  getSchema?: () => StandardSchemaV1 | undefined;
  getValidateTrigger: () => string | string[] | false | undefined;
  getValidateFirst: () => boolean | 'parallel' | undefined;
  getMessageVariables: () => Record<string, string> | undefined;
  getInitialValue: () => unknown;
  hasInitialValue: () => boolean;
  isListField: () => boolean;
  isList: () => boolean;
  isPreserve: () => boolean;
  onStoreChange: (
    snapshot: () => Store,
    info: NotifyInfo,
    hasChangedAncestor: (path: InternalNamePath) => boolean,
  ) => void;
  onMetaChange?: (meta: Meta & { destroy?: boolean }) => void;
}

interface FieldProjection {
  paths: InternalNamePath[];
  listPaths: InternalNamePath[];
  parents?: Map<InternalNamePath, InternalNamePath>;
}

function prepareProjection(
  paths: InternalNamePath[],
  listPaths: InternalNamePath[],
): FieldProjection {
  if (!paths.some((path) => path.length > 1)) return { paths, listPaths };

  const depths = [...new Set(paths.map((path) => path.length))].sort(
    (a, b) => a - b,
  );
  // A requested parent must be shorter than at least one requested field.
  const deepest = depths.pop()!;
  const candidates = new Map<string, InternalNamePath>();
  if (depths.length) {
    for (const path of paths) {
      if (path.length < deepest) candidates.set(namePathKey(path), path);
    }
  }

  const projection: FieldProjection = { paths: [], listPaths };
  const seen = new Set<string>();
  for (const path of paths) {
    let parent: InternalNamePath | undefined;
    for (const depth of depths) {
      if (depth >= path.length) break;
      parent = candidates.get(namePathKey(path.slice(0, depth)));
      if (parent) break;
    }
    if (parent) {
      projection.parents ??= new Map();
      projection.parents.set(path, parent);
      projection.paths.push(path);
    } else {
      const key = namePathKey(path);
      if (seen.has(key)) continue;
      seen.add(key);
      // Duplicate registrations and their children share one parent reference.
      projection.paths.push(candidates.get(key) ?? path);
    }
  }
  return projection;
}

export class FormStore<Values = Store> {
  private values: Store = {};
  private observerSnapshot?: Store;
  private watchSource?: { values: Store; keys: Set<string> };
  private valueRevision = 0;

  getValueRevision() {
    return this.valueRevision;
  }

  private get store() {
    return this.values;
  }

  private set store(values: Store) {
    this.values = values;
    this.valueRevision++;
    this.observerSnapshot = undefined;
    this.watchSource = undefined;
  }

  getObserverSnapshot = () =>
    (this.observerSnapshot ??= cloneStore(this.values));

  getWatchSource() {
    if (!this.watchSource) {
      const values = cloneStore(this.values);
      this.watchSource = { values, keys: new Set(Object.keys(values)) };
    }
    return this.watchSource;
  }

  private initialValues: Store = {};
  private fields = new Set<FieldEntity>();
  private mountedProjection?: FieldProjection;
  private metaMap = new FieldMetaMap();
  private fieldPaths = new PathIndex<FieldEntity>();
  private dependencies = new PathIndex<FieldEntity>();
  private observers = new Set<FieldEntity>();
  private watches = new PathIndex<WatchListener>();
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

  getMeta(path: InternalNamePath): Meta {
    const meta = this.metaMap.get(path);
    return {
      touched: meta?.touched ?? false,
      validating: meta?.validating ?? false,
      validated: meta?.validated ?? false,
      errors: meta?.errors.map(messageText) ?? [],
      warnings: meta?.warnings.map(messageText) ?? [],
      name: [...path],
    };
  }

  getFeedback(path: InternalNamePath) {
    const meta = this.metaMap.get(path);
    return meta?.errors.length ? meta.errors : meta?.warnings;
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
    }
  }

  getInitialValue(path: InternalNamePath): StoreValue {
    const fromForm = getByPath(this.initialValues, path);
    if (fromForm !== undefined) return cloneStore(fromForm);
    for (const entity of this.findEntities([path])) {
      if (entity.hasInitialValue()) {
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

  restoreFieldValue(path: InternalNamePath, value: unknown) {
    this.store = setByPath(this.store, path, cloneStore(value));
    this.notifyWatch([path]);
    this.bumpRevision();
  }

  preservesField(entity: FieldEntity) {
    return this.preserve && entity.isPreserve();
  }

  registerField(entity: FieldEntity): () => void {
    const path = entity.getNamePath();
    const unindex = path.length ? this.fieldPaths.add(path, entity) : undefined;
    this.fields.add(entity);
    this.mountedProjection = undefined;
    this.initEntityValue(entity);
    return () => {
      unindex?.();
      this.fields.delete(entity);
      this.mountedProjection = undefined;
      const currentPath = path;
      if (currentPath.length === 0) return;
      const shouldPreserve = this.preservesField(entity);
      if (!shouldPreserve && !entity.isListField()) {
        const stillRegistered = this.findEntities([currentPath]).length > 0;
        if (!stillRegistered) {
          this.store = removeByPath(this.store, currentPath);
          this.metaMap.delete(currentPath);
          this.notifyWatch([currentPath]);
          this.bumpRevision();
        }
      }
      entity.onMetaChange?.({ ...this.getMeta(currentPath), destroy: true });
    };
  }

  observeField(entity: FieldEntity, paths: InternalNamePath[], all: boolean) {
    const cleanups = paths.map((path) => this.dependencies.add(path, entity));
    if (all) this.observers.add(entity);
    return () => {
      for (const cleanup of cleanups) cleanup();
      this.observers.delete(entity);
    };
  }

  registerWatch(path: InternalNamePath, callback: WatchListener) {
    return this.watches.add(path, callback);
  }

  private notifyWatch(paths: InternalNamePath[]) {
    const targets = new Set<WatchListener>();
    for (const path of paths.length ? paths : [[]])
      this.watches.collect(path, targets, 'related');
    for (const notify of targets) notify(paths);
  }

  private notifyFields(
    namePathList: InternalNamePath[] | null,
    info: NotifyInfo,
    fieldScope: 'ancestors' | 'related' = 'related',
  ) {
    const targets = namePathList ? new Set(this.observers) : this.fields;
    if (namePathList) {
      for (const path of namePathList) {
        this.fieldPaths.collect(path, targets, fieldScope);
        this.dependencies.collect(path, targets, 'related');
      }
    }
    let changedKeys: Set<string> | undefined;
    const hasChangedAncestor = (path: InternalNamePath) => {
      if (!namePathList) return true;
      if (namePathList.length === 1) return startsWithPath(path, namePathList[0]);
      changedKeys ??= new Set(namePathList.map(namePathKey));
      for (let depth = path.length; depth >= 0; depth--) {
        if (changedKeys.has(namePathKey(path.slice(0, depth)))) return true;
      }
      return false;
    };
    for (const entity of targets)
      entity.onStoreChange(this.getObserverSnapshot, info, hasChangedAncestor);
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
    if (!nameList) return this.getNamedFieldEntities();
    const matches = new Set<FieldEntity>();
    for (const name of nameList)
      this.fieldPaths.collect(
        toNamePath(name),
        matches,
        recursive ? 'subtree' : 'exact',
      );
    return [...matches];
  }

  hasFieldValue(path: InternalNamePath) {
    return hasPath(this.store, path);
  }

  getFieldValue(name: NamePath<Values>): StoreValue {
    return this.readValue(toNamePath(name));
  }

  readValue(path: InternalNamePath): StoreValue {
    return cloneStore(getByPath(this.store, path));
  }

  private getProjection(nameList?: NamePath[] | true, filterFunc?: FilterFunc) {
    // Only mounted paths are stable between registrations. Values and filters
    // must reflect the current store on every read.
    const cacheable = !nameList && !filterFunc;
    if (cacheable && this.mountedProjection) return this.mountedProjection;

    const entities = cacheable
      ? this.fields
      : this.findEntities(nameList === true ? undefined : nameList);
    const paths: InternalNamePath[] = [];
    const listPaths: InternalNamePath[] = [];

    for (const entity of entities) {
      const path = entity.getNamePath();
      if (!path.length) continue;
      if (filterFunc && !filterFunc(this.getMeta(path))) continue;
      paths.push(path);
      if (entity.isList()) listPaths.push(path);
    }

    // If explicit nameList was passed and some paths aren't currently mounted,
    // still read them from store (when no filterFunc excludes them).
    if (Array.isArray(nameList) && !filterFunc) {
      const included = new Set(paths.map(namePathKey));
      for (const raw of nameList) {
        const path = toNamePath(raw);
        const key = namePathKey(path);
        if (!included.has(key)) {
          included.add(key);
          paths.push(path);
        }
      }
    }

    const projection = prepareProjection(paths, listPaths);
    if (cacheable) this.mountedProjection = projection;
    return projection;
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

    const { paths, listPaths, parents } = this.getProjection(nameList, filterFunc);
    let out: Store = {};
    // For overlapping projections, copy the outermost requested value where
    // its first child would have appeared, preserving the result's key order.
    const copied = parents && new Set<InternalNamePath>();
    for (const path of paths) {
      const projectedPath = parents?.get(path) ?? path;
      if (copied?.has(projectedPath)) continue;

      const value = getByPath(this.store, projectedPath, MISSING_VALUE);
      if (value === MISSING_VALUE) continue;
      if (
        projectedPath !== path &&
        !hasPath(value, path.slice(projectedPath.length))
      )
        continue;

      copied?.add(projectedPath);
      out = setByPath(out, projectedPath, cloneStore(value));
    }
    for (const listPath of listPaths) {
      // A copied parent already represents the current rows, including removals.
      if (!parents?.has(listPath) && getByPath(out, listPath) === undefined) {
        out = setByPath(out, listPath, []);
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
          name: meta.name,
          errors: meta.errors,
          warnings: meta.warnings,
        };
      });
    }
    return nameList.map((raw) => {
      const path = toNamePath(raw);
      const meta = this.getMeta(path);
      return {
        name: meta.name,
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
    return this.metaMap.get(toNamePath(name))?.touched ?? false;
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

    return this.checkFieldMeta(nameList, 'touched', allFieldsTouched);
  }

  private checkFieldMeta(
    nameList: NamePath[] | undefined,
    flag: 'touched' | 'validating',
    all = false,
  ) {
    const entities = nameList ? this.findEntities(nameList) : this.fields;
    let hasNamedField = false;
    for (const entity of entities) {
      const path = entity.getNamePath();
      if (!path.length) continue;
      hasNamedField = true;
      const matches = this.metaMap.get(path)?.[flag] ?? false;
      if (matches !== all) return matches;
    }
    return all && hasNamedField;
  }

  isFieldValidating(name: NamePath<Values>): boolean {
    return this.metaMap.get(toNamePath(name))?.validating ?? false;
  }

  isFieldsValidating(nameList?: NamePath<Values>[]): boolean {
    return this.checkFieldMeta(nameList, 'validating');
  }

  private emitFieldsChange(
    paths: InternalNamePath[],
    include?: (name: InternalNamePath) => boolean,
  ) {
    if (
      !this.callbacks.onFieldsChange &&
      !(this.formName && this.onProviderChange)
    )
      return;
    const fieldData = (path: InternalNamePath) => ({
      ...this.getMeta(path),
      value: this.readValue(path),
    });
    const changedFields = paths.map(fieldData);
    this.callbacks.onFieldsChange?.(
      changedFields,
      this.getNamedFieldEntities().flatMap((entity) => {
        const name = entity.getNamePath();
        return include && !include(name) ? [] : fieldData(name);
      }),
    );
    if (this.formName && this.onProviderChange) {
      this.onProviderChange(this.formName, changedFields);
    }
  }

  private emitMetaChanges(paths: InternalNamePath[]) {
    for (const entity of this.findEntities(paths)) {
      entity.onMetaChange?.(this.getMeta(entity.getNamePath()));
    }
  }

  private resolveEntityRules(entity: FieldEntity): RuleObject[] {
    return entity
      .getRules()
      .map((rule) => (typeof rule === 'function' ? rule(this.instance) : rule));
  }

  /** Notify together for fields that finish in the same turn, independently of slower rules. */
  private batchValidationFinish() {
    let pendingPaths: InternalNamePath[] = [];
    let notification: Promise<void> | undefined;
    return (path: InternalNamePath) => {
      pendingPaths.push(path);
      notification ??= Promise.resolve().then(() => {
        const paths = pendingPaths;
        pendingPaths = [];
        notification = undefined;
        this.notifyFields(paths, { type: 'validateFinish' });
      });
      return notification;
    };
  }

  /** Trigger validation for all mounted fields that list any of `changedPaths` in `dependencies`. */
  private triggerDependentFields(changedPaths: InternalNamePath[]) {
    const dependents = new Set<FieldEntity>();
    for (const path of changedPaths)
      this.dependencies.collect(path, dependents, 'related');
    if (!dependents.size) return;

    const dependentPaths = Array.from(dependents, (e) => e.getNamePath());
    // Unnamed dependency observers already received the value update. An empty
    // observer name is not a change to the root of the form.
    this.notifyFields(
      dependentPaths.filter((path) => path.length > 0),
      {
        type: 'dependenciesUpdate',
        relatedFields: dependentPaths,
      },
    );

    const notifyFinish =
      dependents.size > 1 ? this.batchValidationFinish() : undefined;
    for (const entity of dependents) {
      const path = entity.getNamePath();
      const meta = this.getMeta(path);
      if (meta.touched || meta.validated || meta.errors.length > 0) {
        void this.validateSingleEntity(
          entity,
          undefined,
          'related',
          notifyFinish,
        );
      }
    }
  }

  private markEdited(path: InternalNamePath) {
    const meta = this.metaMap.ensure(path);
    meta.touched = true;
    meta.validateSeq++;
    meta.validating = false;
  }

  /** Internal user-driven value collection from a Form.Item control. */
  dispatchValueChange(
    namePath: InternalNamePath,
    value: unknown,
    options?: { validate?: boolean; triggerName?: string },
  ) {
    const prevValue = getByPath(this.store, namePath);
    this.store = setByPath(this.store, namePath, cloneStore(value));

    this.markEdited(namePath);

    const allValues =
      this.callbacks.onValuesChange && !sameFieldValue(prevValue, value)
        ? (this.getFieldsValue() as Values)
        : undefined;

    this.notifyFields([namePath], {
      type: 'valueUpdate',
      source: 'internal',
    });
    this.notifyWatch([namePath]);

    if (allValues !== undefined) {
      this.callbacks.onValuesChange?.(
        setByPath({}, namePath, value) as Partial<Values>,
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
    fieldScope: 'ancestors' | 'related' = 'related',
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
      targets.map((entity) =>
        this.validateSingleEntity(entity, triggerName, fieldScope),
      ),
    );
  }

  private async validateSingleEntity(
    entity: FieldEntity,
    triggerName?: string,
    fieldScope: 'ancestors' | 'related' = 'related',
    notifyFinish?: (path: InternalNamePath) => Promise<void>,
  ): Promise<FieldError | undefined> {
    let path = entity.getNamePath();
    let rules = this.resolveEntityRules(entity);
    const schema = entity.getSchema?.();
    if (triggerName && rules.length) {
      rules = rules.filter((rule) => {
        if (!rule.validateTrigger) return true;
        const allowed = Array.isArray(rule.validateTrigger)
          ? rule.validateTrigger
          : [rule.validateTrigger];
        return allowed.includes(triggerName);
      });
      // An unrelated event must not supersede a pending check or its result.
      if (!rules.length && !schema) return;
    }
    const meta = this.metaMap.ensure(path);
    const seq = ++meta.validateSeq;

    let errors: RuleMessage[] = [];
    let warnings: RuleMessage[] = [];
    if (rules.length > 0 || schema) {
      meta.validating = true;
      this.emitMetaChanges([path]);

      const result = await validateFieldRules({
        namePath: path,
        value: this.readValue(path),
        rules,
        messages: this.validateMessages ?? DEFAULT_VALIDATE_MESSAGES,
        validateFirst: entity.getValidateFirst(),
        messageVariables: entity.getMessageVariables(),
        schema,
      });

      // Discard stale out-of-order async results.
      if (meta.validateSeq !== seq) return;
      if (this.metaMap.get(path) !== meta) {
        // A list operation can move the same row while a rule is pending.
        const moved = this.getNamedFieldEntities().find(
          (field) => this.metaMap.get(field.getNamePath()) === meta,
        );
        if (!moved) return;
        path = moved.getNamePath();
      }
      errors = result.errors;
      warnings = result.warnings;
    }

    meta.validating = false;
    meta.validated = true;
    meta.errors = errors;
    meta.warnings = warnings;
    this.emitMetaChanges([path]);
    if (notifyFinish) {
      await notifyFinish(path);
    } else {
      this.notifyFields([path], { type: 'validateFinish' }, fieldScope);
    }
    return {
      name: [...path],
      errors: errors.map(messageText),
      warnings: warnings.map(messageText),
    };
  }

  setFieldValue(name: NamePath<Values>, value: StoreValue) {
    const path = toNamePath(name);
    if (sameFieldValue(getByPath(this.store, path, MISSING_VALUE), value))
      return;
    this.store = setByPath(this.store, path, cloneStore(value));
    this.notifyExternalWrite([path]);
  }

  setFieldsValue(values: unknown) {
    if (!isPlainObject(values)) return;
    const paths: InternalNamePath[] = [];
    this.store = mergeValues(this.store, values, paths);
    if (paths.length) this.notifyExternalWrite(paths);
  }

  private notifyExternalWrite(paths: InternalNamePath[]) {
    const cleared = paths.flatMap((path) => this.metaMap.invalidate(path));
    if (cleared.length) this.emitMetaChanges(cleared);
    this.notifyFields(paths, { type: 'valueUpdate', source: 'external' });
    this.notifyWatch(paths);
    this.triggerDependentFields(paths);
  }

  setFields(fields: FieldData<Values>[], emitChange = true) {
    const touchedPaths: InternalNamePath[] = [];
    const valuePaths: InternalNamePath[] = [];
    for (const field of fields) {
      const path = toNamePath(field.name);
      const prevValue = getByPath(this.store, path);
      const meta = this.metaMap.ensure(path);
      const hasValue = 'value' in field;
      const valueChanged =
        hasValue &&
        (!sameFieldValue(prevValue, field.value) ||
          (prevValue === undefined && !hasPath(this.store, path)));
      const writeValue = hasValue && (emitChange || valueChanged);
      const clearMessages =
        valueChanged && VALIDATION_STATE_KEYS.every((key) => !(key in field));

      const writeErrors =
        'errors' in field &&
        (emitChange || !isEqual(field.errors ?? [], meta.errors));
      const writeWarnings =
        'warnings' in field &&
        (emitChange || !isEqual(field.warnings ?? [], meta.warnings));
      let changed = emitChange || writeValue || writeErrors || writeWarnings;

      // An unchanged controlled echo must leave the pending validator in charge.
      if (
        valueChanged ||
        writeErrors ||
        (meta.validating && field.validating === false)
      ) {
        meta.validateSeq += 1;
        if (field.validating === undefined) meta.validating = false;
      }
      if (clearMessages) {
        meta.errors = [];
        meta.warnings = [];
      }
      if (writeValue) {
        this.store = setByPath(this.store, path, cloneStore(field.value));
        valuePaths.push(path);
      }
      for (const key of ['touched', 'validating', 'validated'] as const) {
        const value = field[key];
        if (value !== undefined && meta[key] !== value) {
          meta[key] = value;
          changed = true;
        }
      }
      if (writeErrors) meta.errors = [...(field.errors ?? [])];
      if (writeWarnings) meta.warnings = [...(field.warnings ?? [])];
      if (changed) touchedPaths.push(path);
    }
    if (touchedPaths.length) {
      this.notifyFields(
        touchedPaths,
        emitChange
          ? { type: 'setField' }
          : { type: 'valueUpdate', source: 'external' },
      );
    }
    this.emitMetaChanges(touchedPaths);
    if (valuePaths.length) this.notifyWatch(valuePaths);
    if (emitChange && touchedPaths.length) {
      this.emitFieldsChange(touchedPaths);
    }
  }

  resetFields(nameList?: NamePath<Values>[]) {
    const paths = nameList?.map((name) => toNamePath(name));
    if (!paths) {
      this.store = cloneStore(this.initialValues);
      this.metaMap.clear();
    } else {
      for (const path of paths) {
        this.metaMap.delete(path, true);
        const initVal = this.getInitialValue(path);
        this.store =
          initVal === undefined
            ? removeByPath(this.store, path)
            : setByPath(this.store, path, initVal);
      }
    }
    for (const entity of this.findEntities(paths, true)) {
      this.initEntityValue(entity);
      entity.onMetaChange?.(this.getMeta(entity.getNamePath()));
    }
    this.notifyFields(paths ?? null, { type: 'reset' });
    this.notifyWatch(paths ?? []);
  }

  async validateFields(
    arg1?: NamePath[] | ValidateOptions,
    arg2?: ValidateOptions,
  ): Promise<Values> {
    const nameList = Array.isArray(arg1) ? arg1 : undefined;
    const options = (Array.isArray(arg1) ? arg2 : (arg1 ?? arg2)) ?? {};

    let targets = this.findEntities(nameList, Boolean(options.recursive));
    if (options.dirty) {
      targets = targets.filter((entity) => {
        const meta = this.metaMap.get(entity.getNamePath());
        return meta?.touched || meta?.validated;
      });
    }

    const revision = this.valueRevision;
    const snapshot = this.getFieldsValue(nameList) as Values;
    const notifyFinish = this.batchValidationFinish();
    const results = await Promise.all(
      targets.map(async (entity) => {
        if (!options.validateOnly) {
          return this.validateSingleEntity(
            entity,
            undefined,
            'related',
            notifyFinish,
          );
        }
        const path = entity.getNamePath();
        const rules = this.resolveEntityRules(entity);
        const schema = entity.getSchema?.();
        if (!rules.length && !schema) return { name: path, errors: [] };
        const { errors } = await validateFieldRules({
          namePath: path,
          value: this.readValue(path),
          rules,
          messages: this.validateMessages ?? DEFAULT_VALIDATE_MESSAGES,
          validateFirst: entity.getValidateFirst(),
          messageVariables: entity.getMessageVariables(),
          schema,
        });
        return { name: [...path], errors: errors.map(messageText) };
      }),
    );
    const values =
      revision === this.valueRevision
        ? snapshot
        : (this.getFieldsValue(nameList) as Values);
    const outOfDate =
      !sameFieldValue(snapshot, values) || results.includes(undefined);
    const errorFields = results
      .filter((r) => r !== undefined)
      .filter((r) => r.errors.length > 0);
    if (!options.validateOnly) {
      this.emitFieldsChange(targets.map((t) => t.getNamePath()));
    }
    if (outOfDate || errorFields.length > 0) {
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

  listLengthChanged(path: InternalNamePath) {
    const value = getByPath(this.store, path);
    return (
      (Array.isArray(value) ? value.length : 0) !==
      this.metaMap.get(path)?.list?.keys.length
    );
  }

  private syncListKeys(path: InternalNamePath, count: number) {
    const meta = this.metaMap.ensure(path);
    meta.list ??= { nextKey: 0, keys: [] };
    const state = meta.list;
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
      Number.isInteger(insertIndex) &&
      insertIndex >= 0 &&
      insertIndex <= list.length
        ? insertIndex
        : list.length;

    const newKey = state.nextKey++;
    list.splice(idx, 0, cloneStore(defaultValue));
    state.keys.splice(idx, 0, newKey);

    if (idx < list.length - 1) {
      this.metaMap.remapRows(listPath, (old) => (old >= idx ? old + 1 : old));
    }

    this.updateList(
      listPath,
      list,
      Array.isArray(current) && idx === list.length - 1,
    );
  }

  private updateList(
    listPath: InternalNamePath,
    list: unknown[],
    appended = false,
  ) {
    this.store = setByPath(this.store, listPath, list);
    this.markEdited(listPath);
    const idx = list.length - 1;
    const changed = appended
      ? [
          [...listPath, idx],
          [...listPath, String(idx)],
          [...listPath, 'length'],
        ]
      : [listPath];
    this.notifyFields(changed, { type: 'listUpdate', path: listPath });
    this.notifyWatch(changed);
    this.callbacks.onValuesChange?.(
      setByPath({}, listPath, cloneStore(list)) as Partial<Values>,
      this.getFieldsValue() as Values,
    );
    void this.validateMatchingTrigger(
      listPath,
      'onChange',
      appended ? 'ancestors' : 'related',
    );
    this.triggerDependentFields(changed);
    // Removed controls are still registered until React commits the new rows.
    this.emitFieldsChange([listPath], (name) => {
      const row = name[listPath.length];
      return (
        typeof row !== 'number' ||
        row < list.length ||
        !startsWithPath(name, listPath)
      );
    });
  }

  listRemove(listPath: InternalNamePath, index: number | number[]) {
    const current = getByPath(this.store, listPath);
    const list = Array.isArray(current) ? [...current] : [];
    const state = this.syncListKeys(listPath, list.length);

    const removeSet = new Set(Array.isArray(index) ? index : [index]);
    if (
      ![...removeSet].some(
        (i) => Number.isInteger(i) && i >= 0 && i < list.length,
      )
    )
      return;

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
    this.metaMap.remapRows(listPath, (old) => indexMap.get(old) ?? null);

    this.updateList(listPath, nextList);
  }

  listMove(listPath: InternalNamePath, from: number, to: number) {
    if (from === to || !Number.isInteger(from) || !Number.isInteger(to)) return;
    const current = getByPath(this.store, listPath);
    const list = Array.isArray(current) ? [...current] : [];
    if (from < 0 || from >= list.length || to < 0 || to >= list.length) return;
    const state = this.syncListKeys(listPath, list.length);

    const [movedItem] = list.splice(from, 1);
    list.splice(to, 0, movedItem);
    const [movedKey] = state.keys.splice(from, 1);
    state.keys.splice(to, 0, movedKey);

    this.metaMap.remapRows(listPath, (old) => {
      if (old === from) return to;
      if (from < to && old > from && old <= to) return old - 1;
      if (to < from && old >= to && old < from) return old + 1;
      return old;
    });

    this.updateList(listPath, list);
  }
}
