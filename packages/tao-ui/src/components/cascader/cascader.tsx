import {
  type CSSProperties,
  forwardRef,
  type ReactElement,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type Ref,
  type RefAttributes,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  type TaoStatus,
  useTaoDirection,
  useTaoInternalConfig,
} from '../../provider/tao-context';
import type { TaoSize } from '../../provider/tao-provider';
import { isEqual } from '../../utils/rc-compat';
import { mergeRefs } from '../../utils/refs';
import { cx } from '../../utils/semantic';
import { ChevronDownIcon, CloseIcon } from '../select/select-icons';
import { Spinner } from '../spinner/spinner';
import {
  renderEngineNode,
  resolveSemantic,
  SelectEngine,
  type SelectEngineBaseProps,
  type SelectEngineDisplayValue,
  type SelectEnginePart,
  type SelectEngineRef,
  type SelectEngineSemantic,
  type SelectEngineVariant,
  selectAllowClear,
} from '../tree-select/select-engine';
import { useCascaderMenus } from './cascader-menus';
import {
  buildPathEntities,
  defaultDisplayRender,
  fillCascaderFieldNames,
  getCascaderValueState,
  getDisplayPaths,
  SHOW_CHILD,
  SHOW_PARENT,
  type ShowCheckedStrategy,
  type SingleValueType,
  searchCascaderOptions,
  selectCascaderPath,
  toPathKey,
  toPathOptions,
  toRawPaths,
} from './cascader-model';
import '../../theme/control.css';
import '../tree-select/select-engine.css';
import './cascader.css';
import { useXsBreakpoint } from '../../utils/breakpoint';
import { useMobileTitle } from '../../utils/field-label';
import { Button } from '../button/button';
import { Drawer } from '../drawer/drawer';

export interface BaseOptionType {
  disabled?: boolean;
  disableCheckbox?: boolean;
  label?: ReactNode;
  value?: string | number | null;
  children?: DefaultOptionType[];
}
// biome-ignore lint/suspicious/noExplicitAny: options carry arbitrary user fields.
export type DefaultOptionType = BaseOptionType & Record<string, any>;
export interface FieldNames<
  OptionType extends DefaultOptionType = DefaultOptionType,
  ValueField extends keyof OptionType = keyof OptionType,
> {
  label?: keyof OptionType;
  value?: keyof OptionType | ValueField;
  children?: keyof OptionType;
}
export interface SearchConfig<
  OptionType extends DefaultOptionType = DefaultOptionType,
  ValueField extends keyof OptionType = keyof OptionType,
> {
  filter?: (
    inputValue: string,
    options: OptionType[],
    fieldNames: FieldNames<OptionType, ValueField>,
  ) => boolean;
  render?: (
    inputValue: string,
    path: OptionType[],
    prefixCls: string,
    fieldNames: FieldNames<OptionType, ValueField>,
  ) => ReactNode;
  sort?: (
    a: OptionType[],
    b: OptionType[],
    inputValue: string,
    fieldNames: FieldNames<OptionType, ValueField>,
  ) => number;
  matchInputWidth?: boolean;
  limit?: number | false;
  searchValue?: string;
  onSearch?: (value: string) => void;
  autoClearSearchValue?: boolean;
}
type ValueType<
  OptionType extends DefaultOptionType,
  ValueField extends keyof OptionType,
> = keyof OptionType extends ValueField
  ? unknown extends OptionType['value']
    ? OptionType[ValueField]
    : OptionType['value']
  : OptionType[ValueField];
type GetValueType<
  OptionType extends DefaultOptionType,
  ValueField extends keyof OptionType,
  Multiple,
> = false extends Multiple
  ? ValueType<Required<OptionType>, ValueField>[]
  : ValueType<Required<OptionType>, ValueField>[][];
type GetOptionType<OptionType, Multiple> = false extends Multiple
  ? OptionType[]
  : OptionType[][];

export type CascaderRef = Omit<SelectEngineRef, 'scrollTo'>;
export type FieldNamesType = FieldNames;
export type FilledFieldNamesType = Required<FieldNamesType>;
export type CascaderSemanticPart =
  | SelectEnginePart
  | 'popup.root'
  | 'popup.list'
  | 'popup.listItem';
export type CascaderSemanticType = {
  classNames?: SelectEngineSemantic<string, 'list' | 'listItem'>;
  styles?: SelectEngineSemantic<CSSProperties, 'list' | 'listItem'>;
};

interface CascaderValueProps<
  OptionType extends DefaultOptionType,
  ValueField extends keyof OptionType,
  Multiple extends boolean,
> {
  /** @deprecated The native cascader has no prefix class. */
  prefixCls?: string;
  options?: OptionType[];
  fieldNames?: FieldNames<OptionType, ValueField>;
  value?: GetValueType<OptionType, ValueField, Multiple>;
  defaultValue?: GetValueType<OptionType, ValueField, Multiple>;
  onChange?: (
    value: GetValueType<OptionType, ValueField, Multiple>,
    selectOptions: GetOptionType<OptionType, Multiple>,
  ) => void;
  multiple?: Multiple;
  changeOnSelect?: boolean;
  showCheckedStrategy?: ShowCheckedStrategy;
  /** Check parents and children independently in multiple mode. */
  checkStrictly?: boolean;
  loadData?: (selectOptions: OptionType[]) => void;
  expandTrigger?: 'hover' | 'click';
  expandIcon?: ReactNode;
  loadingIcon?: ReactNode;
  optionRender?: (option: OptionType) => ReactNode;
  notFoundContent?: ReactNode;
  disabled?: boolean;
  direction?: 'ltr' | 'rtl';
}

export interface CascaderProps<
  OptionType extends DefaultOptionType = DefaultOptionType,
  ValueField extends keyof OptionType = keyof OptionType,
  Multiple extends boolean = boolean,
> extends Omit<SelectEngineBaseProps, 'direction' | 'disabled'>,
    CascaderValueProps<OptionType, ValueField, Multiple> {
  /** Custom trigger element that replaces the selector. */
  children?: ReactElement;
  displayRender?: (
    label: string[],
    selectedOptions?: OptionType[],
  ) => ReactNode;
  /** Custom checkbox content in multiple mode. */
  checkable?: ReactNode;
  /** @deprecated Use showSearch.autoClearSearchValue. */
  autoClearSearchValue?: boolean;
  showSearch?:
    | boolean
    | (SearchConfig<OptionType> & { searchIcon?: ReactNode });
  /** @deprecated Use showSearch.searchValue. */
  searchValue?: string;
  /** @deprecated Use showSearch.onSearch. */
  onSearch?: (value: string) => void;
  /** @deprecated Internal rc option; ignored. */
  popupPrefixCls?: string;
  popupMenuColumnStyle?: CSSProperties;
  /** Use a bottom drawer. Automatically enabled below 576px. */
  mobile?: boolean;
  /** Drawer title; defaults to the field label, then localized selection text. */
  mobileTitle?: ReactNode;
  size?: TaoSize | 'middle';
  variant?: SelectEngineVariant;
  status?: TaoStatus;
  bordered?: boolean;
  showArrow?: boolean;
  rootClassName?: string;
  classNames?:
    | CascaderSemanticType['classNames']
    | ((info: {
        props: CascaderProps<OptionType, ValueField, Multiple>;
      }) => CascaderSemanticType['classNames']);
  styles?:
    | CascaderSemanticType['styles']
    | ((info: {
        props: CascaderProps<OptionType, ValueField, Multiple>;
      }) => CascaderSemanticType['styles']);
  dropdownClassName?: string;
  dropdownStyle?: CSSProperties;
  dropdownRender?: (menu: ReactElement) => ReactNode;
  popupRender?: (menu: ReactElement) => ReactNode;
  dropdownMenuColumnStyle?: CSSProperties;
  onDropdownVisibleChange?: (visible: boolean) => void;
  onOpenChange?: (open: boolean) => void;
}
export type CascaderAutoProps<
  OptionType extends DefaultOptionType = DefaultOptionType,
  ValueField extends keyof OptionType = keyof OptionType,
> =
  | (CascaderProps<OptionType, ValueField, false> & { multiple?: false })
  | (CascaderProps<OptionType, ValueField, true> & { multiple: true });

type Option = Record<string, unknown>;
const EMPTY_OPTIONS: Option[] = [];

function ExpandIcon() {
  return (
    <span data-tao-cascader-expand="">
      <ChevronDownIcon />
    </span>
  );
}

function copyPaths(paths: SingleValueType[]) {
  return paths.map((path) => [...path]);
}

/** Value, conduction and change payloads shared by Cascader and Panel. */
function useCascaderValue(
  props: CascaderValueProps<DefaultOptionType, string, boolean>,
) {
  const multiple = !!props.multiple;
  const checkStrictly = !!props.checkStrictly;
  const strategy = props.showCheckedStrategy ?? SHOW_PARENT;
  const fieldsKey = JSON.stringify(props.fieldNames ?? {});
  // biome-ignore lint/correctness/useExhaustiveDependencies: field names are compared by value.
  const fields = useMemo(
    () => fillCascaderFieldNames(props.fieldNames),
    [fieldsKey],
  );
  const options = (props.options ?? EMPTY_OPTIONS) as Option[];
  const entities = useMemo(
    () => buildPathEntities(options, fields),
    [options, fields],
  );
  const controlled = 'value' in props;
  const [innerPaths, setInnerPaths] = useState(() =>
    toRawPaths(props.defaultValue),
  );
  const rawPaths = useMemo(
    () => (controlled ? toRawPaths(props.value) : innerPaths),
    [controlled, props.value, innerPaths],
  );
  const stateOf = (paths: SingleValueType[]) =>
    getCascaderValueState(
      paths,
      options,
      fields,
      entities,
      multiple,
      checkStrictly,
    );
  const nextPaths = (path: SingleValueType, paths: SingleValueType[]) =>
    selectCascaderPath(
      path,
      stateOf(paths),
      entities,
      fields,
      multiple,
      checkStrictly,
      strategy,
    );
  const optionsOf = (path: SingleValueType) =>
    toPathOptions(path, options, fields).map((item) => item.option);
  const commit = (paths: SingleValueType[]) => {
    if (!controlled) setInnerPaths(copyPaths(paths));
    if (!props.onChange) return;
    const values = copyPaths(paths);
    const selected = paths.map(optionsOf);
    (props.onChange as (value: unknown, selected: unknown) => void)(
      multiple ? values : values[0],
      multiple ? selected : selected[0],
    );
  };
  return {
    multiple,
    checkStrictly,
    strategy,
    fields,
    options,
    entities,
    rawPaths,
    stateOf,
    nextPaths,
    commit,
    reset: () => {
      if (!controlled) setInnerPaths(toRawPaths(props.defaultValue));
    },
  };
}

function keySets(state: ReturnType<typeof getCascaderValueState>) {
  return {
    checkedKeys: new Set(state.checked.map(toPathKey)),
    halfKeys: new Set(state.half.map(toPathKey)),
  };
}

function InternalCascader<
  OptionType extends DefaultOptionType = DefaultOptionType,
  ValueField extends keyof OptionType = keyof OptionType,
  Multiple extends boolean = boolean,
>(
  props: CascaderProps<OptionType, ValueField, Multiple>,
  ref: Ref<CascaderRef>,
) {
  const config = useTaoInternalConfig();
  const {
    size: sizeProp = config.size,
    disabled = config.disabled,
    variant = props.bordered === false ? 'borderless' : config.variant,
    status,
    className,
    rootClassName,
    style,
    classNames,
    styles,
    mobile,
    mobileTitle,
    open: openProp,
    defaultOpen = false,
    showSearch,
    suffix,
    suffixIcon,
    showArrow = true,
    allowClear = true,
    clearIcon,
    removeIcon = <CloseIcon small />,
    expandIcon = <ExpandIcon />,
    loadingIcon = <Spinner size="small" />,
    notFoundContent = config.locale.noResults,
    popupClassName,
    dropdownClassName,
    popupStyle,
    dropdownStyle,
    popupRender,
    dropdownRender,
    popupMenuColumnStyle,
    dropdownMenuColumnStyle,
    onOpenChange,
    onDropdownVisibleChange,
    onPopupVisibleChange,
    displayRender,
    children,
    loading,
  } = props;
  const size = sizeProp === 'middle' ? 'medium' : sizeProp;
  const resolvedProps = { ...props, size, disabled, variant };
  const classes = resolveSemantic(classNames, resolvedProps);
  const semanticStyles = resolveSemantic(styles, resolvedProps);
  const renderPopup = popupRender ?? dropdownRender;
  const xs = useXsBreakpoint(mobile === undefined);
  const requestedMobile = mobile ?? xs;
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  if (disabled && internalOpen) setInternalOpen(false);
  const open = !disabled && (openProp ?? internalOpen);
  const [mobilePresentation, setMobilePresentation] = useState(requestedMobile);
  if (
    (!open || mobilePresentation === undefined) &&
    mobilePresentation !== requestedMobile
  ) {
    setMobilePresentation(requestedMobile);
  }
  const isMobile = (open ? mobilePresentation : requestedMobile) ?? false;
  const mobileOpen = isMobile && open;
  const title = useMobileTitle(mobileTitle, config.locale.select);
  const triggerRef = useRef<CascaderRef>(null);
  const [direction, directionRef] = useTaoDirection(props.direction);
  const mergedRef = useMemo(
    () =>
      mergeRefs<CascaderRef>(triggerRef, ref, (node) =>
        directionRef(node?.nativeElement ?? null),
      ),
    [ref, directionRef],
  );
  const popupId = `${useId()}-cascader`;
  const model = useCascaderValue(
    props as CascaderValueProps<DefaultOptionType, string, boolean>,
  );
  const { multiple, fields, options, entities } = model;

  // ---- mobile multiple draft ----
  const value = model.rawPaths;
  const [draft, setDraft] = useState<SingleValueType[]>();
  const draftSource = mobileOpen && multiple ? value : undefined;
  const [previousDraftSource, setPreviousDraftSource] = useState(draftSource);
  if (!isEqual(previousDraftSource, draftSource)) {
    setPreviousDraftSource(draftSource);
    setDraft(undefined);
  }
  const locked = (path: SingleValueType) => {
    const entity = entities.map.get(toPathKey(path));
    return (
      !!entity &&
      (entity.nodes.some((node) => node.disabled) ||
        !!entity.node.disableCheckbox)
    );
  };
  let menuPaths = value;
  if (mobileOpen && multiple && draft) {
    // Reconcile pending edits with the current tree, including newly locked paths.
    const committed = new Set(value.map(toPathKey));
    menuPaths = draft.filter((path) => {
      const key = toPathKey(path);
      return committed.has(key) || (entities.map.has(key) && !locked(path));
    });
    const pending = new Set(menuPaths.map(toPathKey));
    value.forEach((path, index) => {
      if (!pending.has(toPathKey(path)) && locked(path))
        menuPaths.splice(index, 0, path);
    });
  }
  const valueState = useMemo(
    () =>
      getCascaderValueState(
        value,
        options,
        fields,
        entities,
        multiple,
        model.checkStrictly,
      ),
    [value, options, fields, entities, multiple, model.checkStrictly],
  );
  const state =
    menuPaths === value
      ? valueState
      : getCascaderValueState(
          menuPaths,
          options,
          fields,
          entities,
          multiple,
          model.checkStrictly,
        );

  // ---- search ----
  const searchConfig = typeof showSearch === 'object' ? showSearch : {};
  const autoClearSearchValue =
    searchConfig.autoClearSearchValue ?? props.autoClearSearchValue ?? true;
  const [internalSearch, setInternalSearch] = useState('');
  const searchProp = searchConfig.searchValue ?? props.searchValue;
  const searchValue = showSearch ? (searchProp ?? internalSearch) : '';
  const changeSearch = (next: string, notify = true) => {
    setInternalSearch(next);
    if (notify) (searchConfig.onSearch ?? props.onSearch)?.(next);
  };
  // Closing discards the query, like a native select.
  const [previousOpen, setPreviousOpen] = useState(open);
  if (previousOpen !== open) {
    setPreviousOpen(open);
    if (!open) setInternalSearch('');
  }
  const enableHalfPath = !!props.changeOnSelect || multiple;
  const {
    filter: searchFilter,
    render: searchRender,
    sort: searchSort,
    limit: searchLimit,
  } = searchConfig;
  const searchOptions = useMemo(
    () =>
      open && searchValue
        ? searchCascaderOptions(
            searchValue,
            options,
            fields,
            {
              filter: searchFilter,
              render: searchRender,
              sort: searchSort,
              limit: searchLimit,
            } as never,
            'tao-cascader',
            enableHalfPath,
          )
        : EMPTY_OPTIONS,
    [
      open,
      searchValue,
      options,
      fields,
      searchFilter,
      searchRender,
      searchSort,
      searchLimit,
      enableHalfPath,
    ],
  );

  // ---- open ----
  const changeOpen = (next: boolean) => {
    if (openProp === undefined) {
      setInternalOpen(next);
      if (!next && isMobile) {
        if (searchValue) changeSearch('');
        triggerRef.current?.focus();
      }
    }
    (onOpenChange ?? onPopupVisibleChange ?? onDropdownVisibleChange)?.(next);
  };
  const setOpen = (next: boolean) => {
    if (disabled || next === !!open) return;
    changeOpen(next);
  };

  // ---- selection ----
  const select = (path: SingleValueType) => {
    if (!multiple || autoClearSearchValue) setInternalSearch('');
    const next = model.nextPaths(path, menuPaths);
    if (mobileOpen && multiple) setDraft(next);
    else model.commit(next);
  };

  const { checkedKeys, halfKeys } = useMemo(() => keySets(state), [state]);
  const menus = useCascaderMenus({
    options,
    searchOptions,
    searchValue,
    fields,
    checkedKeys,
    halfKeys,
    firstValue: state.checked[0],
    multiple,
    checkable: props.checkable,
    changeOnSelect: props.changeOnSelect,
    expandTrigger: isMobile ? 'click' : props.expandTrigger,
    expandIcon,
    loadingIcon,
    loadData: props.loadData as never,
    open: !!open,
    disabled,
    notFoundContent,
    optionRender: props.optionRender as never,
    onScroll: props.onPopupScroll,
    listClassName: classes?.popup?.list,
    listStyle: semanticStyles?.popup?.list,
    itemClassName: classes?.popup?.listItem,
    itemStyle: semanticStyles?.popup?.listItem,
    columnStyle: popupMenuColumnStyle ?? dropdownMenuColumnStyle,
    idPrefix: popupId,
    direction,
    onSelect: select,
    toggleOpen: setOpen,
  });

  // ---- display ----
  const { pathByKey, displayValues } = useMemo(() => {
    const displayPaths = getDisplayPaths(
      valueState,
      entities,
      fields,
      model.checkStrictly,
      model.strategy,
    );
    const byKey = new Map<string, SingleValueType>();
    const values: SelectEngineDisplayValue[] = displayPaths.map((path) => {
      const key = toPathKey(path);
      byKey.set(key, path);
      const entity = entities.map.get(key);
      const matchedNodes =
        entity &&
        entity.nodes.length === path.length &&
        entity.nodes.every((node, i) => node[fields.value] === path[i])
          ? entity.nodes
          : null;
      const resolvedOptions = matchedNodes
        ? matchedNodes
        : toPathOptions(path, options, fields).map((item) => item.option);
      const labels = resolvedOptions.map(
        (option, i) => (option?.[fields.label] as ReactNode) ?? path[i],
      );
      const isDisabled = multiple
        ? !!entity &&
          (entity.nodes.some((node) => node.disabled) ||
            !!entity.node.disableCheckbox)
        : !!resolvedOptions.at(-1)?.disabled;
      return {
        key,
        value: path.join('__TAO_CASCADER_SPLIT__'),
        label: displayRender
          ? displayRender(labels as string[], resolvedOptions as OptionType[])
          : defaultDisplayRender(labels, multiple),
        disabled: isDisabled,
      };
    });
    return { pathByKey: byKey, displayValues: values };
  }, [
    valueState,
    entities,
    fields,
    model.checkStrictly,
    model.strategy,
    options,
    multiple,
    displayRender,
  ]);

  const navigateMobile = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape' || event.key === 'Backspace') return;
    menus.onKeyDown(event);
  };

  const confirmDraft = () => {
    if (draft && !isEqual(menuPaths, value)) model.commit(menuPaths);
    changeOpen(false);
  };

  const matchInputWidth =
    !!searchValue && searchConfig.matchInputWidth !== false;
  const popup = (
    <div id={popupId} data-tao-cascader-popup="" onScroll={props.onPopupScroll}>
      {renderPopup ? renderPopup(menus.menus) : menus.menus}
    </div>
  );

  return (
    <>
      <SelectEngine
        ref={mergedRef as Ref<SelectEngineRef>}
        base={{
          ...props,
          className: cx(className, rootClassName),
          style,
          popupClassName: cx(
            popupClassName ?? dropdownClassName,
            rootClassName,
          ),
          popupStyle: { ...dropdownStyle, ...popupStyle },
          popupMatchSelectWidth: props.popupMatchSelectWidth ?? matchInputWidth,
          removeIcon,
        }}
        rootAttributes={{ 'data-tao-cascader': '' }}
        size={size}
        variant={variant}
        status={status}
        disabled={disabled}
        direction={direction}
        classNames={classes}
        styles={semanticStyles}
        mode={multiple ? 'multiple' : 'single'}
        values={displayValues}
        showSearch={!!showSearch && !isMobile}
        searchValue={isMobile ? '' : searchValue}
        onSearchChange={(next, composing) => {
          setInternalSearch(next);
          if (!composing) (searchConfig.onSearch ?? props.onSearch)?.(next);
        }}
        open={!!open}
        onOpenChange={setOpen}
        onNavigate={menus.onKeyDown}
        activeDescendantId={menus.activeId}
        popupId={popupId}
        popupRole={isMobile ? 'dialog' : 'listbox'}
        onRemove={(item) => {
          const path = pathByKey.get(String(item.key));
          if (path) select(path);
        }}
        clear={selectAllowClear(allowClear, clearIcon)}
        onFormReset={() => {
          model.reset();
          setDraft(undefined);
          setInternalSearch('');
          setInternalOpen(false);
        }}
        onClear={() => {
          props.onClear?.();
          const remaining = multiple ? value.filter(locked) : [];
          if (remaining.length !== value.length) model.commit(remaining);
          if (searchValue) changeSearch('', false);
        }}
        suffix={
          loading ? (
            <Spinner size="small" />
          ) : suffix !== undefined ? (
            renderEngineNode(suffix)
          ) : suffixIcon !== undefined ? (
            renderEngineNode(suffixIcon)
          ) : showArrow ? (
            <ChevronDownIcon />
          ) : null
        }
        popup={popup}
        trigger={children}
      />
      {isMobile && (
        <Drawer
          open={mobileOpen}
          onClose={() => changeOpen(false)}
          placement="bottom"
          title={title}
          height="70vh"
          classNames={{ root: classes?.popup?.root }}
          styles={{ root: semanticStyles?.popup?.root }}
          footer={
            multiple ? (
              <Button
                size="large"
                style={{ width: '100%' }}
                disabled={disabled}
                onClick={confirmDraft}
              >
                {config.locale.done}
              </Button>
            ) : undefined
          }
        >
          {showSearch && (
            <input
              data-tao-cascader-search=""
              type="search"
              aria-label={config.locale.searchOptions}
              placeholder={config.locale.searchPlaceholder}
              value={searchValue}
              disabled={disabled}
              onChange={(event) => changeSearch(event.target.value)}
              onKeyDown={navigateMobile}
            />
          )}
          <fieldset
            data-tao-cascader-mobile-container=""
            dir={direction}
            aria-label={config.locale.select}
            tabIndex={showSearch ? -1 : 0}
            onKeyDown={navigateMobile}
          >
            <div
              id={popupId}
              data-tao-cascader-popup=""
              data-tao-cascader-mobile=""
              onScroll={props.onPopupScroll}
            >
              {renderPopup ? renderPopup(menus.menus) : menus.menus}
            </div>
          </fieldset>
        </Drawer>
      )}
    </>
  );
}

type PanelPickType =
  | 'value'
  | 'defaultValue'
  | 'changeOnSelect'
  | 'onChange'
  | 'options'
  | 'prefixCls'
  | 'multiple'
  | 'checkStrictly'
  | 'fieldNames'
  | 'showCheckedStrategy'
  | 'loadData'
  | 'expandTrigger'
  | 'expandIcon'
  | 'loadingIcon'
  | 'className'
  | 'rootClassName'
  | 'style'
  | 'direction'
  | 'notFoundContent'
  | 'disabled'
  | 'optionRender';
export type CascaderPanelProps<
  OptionType extends DefaultOptionType = DefaultOptionType,
  ValueField extends keyof OptionType = keyof OptionType,
  Multiple extends boolean = boolean,
> = Pick<CascaderProps<OptionType, ValueField, Multiple>, PanelPickType>;
export type CascaderPanelAutoProps<
  OptionType extends DefaultOptionType = DefaultOptionType,
  ValueField extends keyof OptionType = keyof OptionType,
> =
  | (CascaderPanelProps<OptionType, ValueField, false> & { multiple?: false })
  | (CascaderPanelProps<OptionType, ValueField, true> & { multiple: true });

export function CascaderPanel<
  OptionType extends DefaultOptionType = DefaultOptionType,
  ValueField extends keyof OptionType = keyof OptionType,
  Multiple extends boolean = boolean,
>(props: CascaderPanelProps<OptionType, ValueField, Multiple>) {
  const config = useTaoInternalConfig();
  const {
    className,
    rootClassName,
    style,
    disabled = config.disabled,
    notFoundContent = config.locale.noResults,
    expandIcon = <ExpandIcon />,
    loadingIcon = <Spinner size="small" />,
  } = props;
  const [direction, directionRef] = useTaoDirection(props.direction);
  const idPrefix = `${useId()}-cascader`;
  const model = useCascaderValue(
    props as CascaderValueProps<DefaultOptionType, string, boolean>,
  );
  const state = model.stateOf(model.rawPaths);
  const { checkedKeys, halfKeys } = keySets(state);
  const menus = useCascaderMenus({
    options: model.options,
    searchOptions: [],
    searchValue: '',
    fields: model.fields,
    checkedKeys,
    halfKeys,
    firstValue: state.checked[0],
    multiple: model.multiple,
    changeOnSelect: props.changeOnSelect,
    expandTrigger: props.expandTrigger,
    expandIcon,
    loadingIcon,
    loadData: props.loadData as never,
    open: true,
    disabled,
    notFoundContent,
    optionRender: props.optionRender as never,
    idPrefix,
    direction,
    onSelect: (path) => model.commit(model.nextPaths(path, model.rawPaths)),
    toggleOpen: () => {},
  });
  return (
    <div
      ref={directionRef}
      data-tao-cascader-panel=""
      data-tao-cascader-popup=""
      data-tao-empty={!model.options.length || undefined}
      className={cx(className, rootClassName)}
      style={style}
      dir={direction}
    >
      {model.options.length ? menus.menus : notFoundContent}
    </div>
  );
}

const CascaderComponent = forwardRef(InternalCascader) as <
  OptionType extends DefaultOptionType = DefaultOptionType,
  ValueField extends keyof OptionType = keyof OptionType,
>(
  props: CascaderAutoProps<OptionType, ValueField> & RefAttributes<CascaderRef>,
) => ReactElement;
export const Cascader = Object.assign(CascaderComponent, {
  SHOW_PARENT,
  SHOW_CHILD,
  Panel: CascaderPanel,
} as const);
