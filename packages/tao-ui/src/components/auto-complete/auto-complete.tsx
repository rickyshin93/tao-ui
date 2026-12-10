import {
  Children,
  type CSSProperties,
  cloneElement,
  forwardRef,
  isValidElement,
  type Key,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefAttributes,
  useCallback,
  useEffect,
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
import { mergeRefs } from '../../utils/refs';
import { cx } from '../../utils/semantic';
import { PopupMenu } from '../select/popup-menu';
import {
  renderEngineNode,
  resolveSemantic,
  SelectEngine,
  type SelectEngineBaseProps,
  type SelectEngineRef,
  type SelectEngineSemantic,
  type SelectEngineVariant,
  selectAllowClear,
} from '../tree-select/select-engine';
import '../../theme/control.css';
import '../tree-select/select-engine.css';
import './auto-complete.css';

export interface BaseOptionType {
  disabled?: boolean;
  className?: string;
  title?: string;
  // biome-ignore lint/suspicious/noExplicitAny: option records carry arbitrary consumer fields.
  [name: string]: any;
}
export interface DefaultOptionType extends BaseOptionType {
  label?: ReactNode;
  value?: string | number | null;
  children?: Omit<DefaultOptionType, 'children'>[];
}
export interface AutoCompleteFieldNames {
  value?: string;
  label?: string;
  groupLabel?: string;
  options?: string;
}
export interface AutoCompleteFlattenOption<OptionType> {
  label?: ReactNode;
  value?: string | number | null;
  key: Key;
  data: OptionType;
  groupOption?: boolean;
  group?: boolean;
}
export type AutoCompleteFilterFunc<OptionType> = (
  inputValue: string,
  option?: OptionType,
) => boolean;
export interface AutoCompleteOptionProps
  extends Omit<DefaultOptionType, 'label'> {
  children?: ReactNode;
  value?: string | number | null;
}

export type AutoCompleteRef = SelectEngineRef;
export type AutoCompleteOption = DefaultOptionType;
export type AutoCompleteSemanticPart =
  | 'root'
  | 'prefix'
  | 'input'
  | 'placeholder'
  | 'content'
  | 'clear'
  | 'popup.root'
  | 'popup.list'
  | 'popup.listItem';
export type AutoCompleteSemanticType = {
  classNames?: SelectEngineSemantic<string, 'list' | 'listItem'>;
  styles?: SelectEngineSemantic<CSSProperties, 'list' | 'listItem'>;
};
export interface DataSourceItemObject {
  value: string;
  text: string;
}
export type DataSourceItemType = DataSourceItemObject | ReactNode;
export interface AutoCompleteProps<
  ValueType = string,
  OptionType extends BaseOptionType = DefaultOptionType,
> extends Omit<SelectEngineBaseProps, 'loading'> {
  /** @deprecated The native engine has no prefix class. */
  prefixCls?: string;
  value?: ValueType | null;
  defaultValue?: ValueType | null;
  onChange?: (value: ValueType, option?: OptionType | OptionType[]) => void;
  onSearch?: (value: string) => void;
  onSelect?: (value: ValueType, option: OptionType) => void;
  onActive?: (value: ValueType) => void;
  options?: OptionType[];
  children?: ReactNode;
  fieldNames?: AutoCompleteFieldNames;
  filterOption?: boolean | AutoCompleteFilterFunc<OptionType>;
  backfill?: boolean;
  defaultActiveFirstOption?: boolean;
  optionRender?: (
    option: AutoCompleteFlattenOption<OptionType>,
    info: { index: number },
  ) => ReactNode;
  listHeight?: number;
  /** @deprecated Options render natively without virtualization. */
  listItemHeight?: number;
  /** @deprecated Options render natively without virtualization. */
  virtual?: boolean;
  components?: { input?: ReactElement };
  size?: TaoSize | 'middle';
  variant?: SelectEngineVariant;
  status?: TaoStatus;
  bordered?: boolean;
  showArrow?: boolean;
  rootClassName?: string;
  dataSource?: DataSourceItemType[];
  classNames?:
    | AutoCompleteSemanticType['classNames']
    | ((info: {
        props: AutoCompleteProps<ValueType, OptionType>;
      }) => AutoCompleteSemanticType['classNames']);
  styles?:
    | AutoCompleteSemanticType['styles']
    | ((info: {
        props: AutoCompleteProps<ValueType, OptionType>;
      }) => AutoCompleteSemanticType['styles']);
  showSearch?:
    | boolean
    | {
        filterOption?: boolean | AutoCompleteFilterFunc<OptionType>;
        onSearch?: (value: string) => void;
        searchIcon?: ReactNode;
      };
  dropdownClassName?: string;
  dropdownStyle?: CSSProperties;
  dropdownRender?: (menu: ReactElement) => ReactNode;
  popupRender?: (menu: ReactElement) => ReactNode;
  dropdownMatchSelectWidth?: boolean | number;
  onDropdownVisibleChange?: (visible: boolean) => void;
  onOpenChange?: (open: boolean) => void;
}

function AutoCompleteOptionElement(_props: AutoCompleteOptionProps): null {
  return null;
}

interface Row<OptionType> {
  key: Key;
  data: OptionType;
  value?: string | number | null;
  label?: ReactNode;
  group: boolean;
  disabled: boolean;
}

function includes(test: unknown, search: string): boolean {
  return [test].flat().join('').toUpperCase().includes(search);
}

function InternalAutoComplete<
  ValueType = string,
  OptionType extends BaseOptionType = DefaultOptionType,
>(props: AutoCompleteProps<ValueType, OptionType>, ref: Ref<AutoCompleteRef>) {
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
    children,
    dataSource,
    components,
    options,
    fieldNames,
    suffix,
    suffixIcon,
    allowClear,
    clearIcon,
    popupClassName,
    dropdownClassName,
    popupStyle,
    dropdownStyle,
    popupRender,
    dropdownRender,
    onOpenChange,
    onDropdownVisibleChange,
    onPopupVisibleChange,
    popupMatchSelectWidth,
    dropdownMatchSelectWidth,
    listHeight = 256,
    showSearch = true,
    notFoundContent,
    backfill,
    defaultActiveFirstOption = false,
    optionRender,
    onChange,
    onSelect,
    onActive,
    onClear,
  } = props;
  const size = sizeProp === 'middle' ? 'medium' : sizeProp;
  const resolvedProps = { ...props, size, disabled, variant };
  const classes = resolveSemantic(classNames, resolvedProps);
  const semanticStyles = resolveSemantic(styles, resolvedProps);
  const renderPopup = popupRender ?? dropdownRender;
  const [direction, directionRef] = useTaoDirection(props.direction);
  const listId = `${useId()}-list`;

  // ---- input children ----
  const nodes = Children.toArray(children);
  const customChild =
    nodes.length === 1 &&
    isValidElement(nodes[0]) &&
    nodes[0].type !== AutoCompleteOptionElement
      ? nodes[0]
      : undefined;
  let customInput = customChild ?? components?.input;
  if (
    status &&
    isValidElement<{ status?: TaoStatus }>(customInput) &&
    typeof customInput.type !== 'string' &&
    customInput.props.status == null
  ) {
    customInput = cloneElement(
      customInput as ReactElement<{ status?: TaoStatus }>,
      { status },
    );
  }

  // ---- options ----
  const valueField = fieldNames?.value ?? 'value';
  const labelField = fieldNames?.label ?? 'label';
  const optionsField = fieldNames?.options ?? 'options';
  const groupLabelField = fieldNames?.groupLabel ?? labelField;
  const sourceOptions = useMemo((): OptionType[] => {
    if (options) return options;
    if (dataSource)
      return dataSource.flatMap((item): OptionType[] => {
        if (typeof item === 'string' || typeof item === 'number')
          return [
            { value: String(item), label: item } as unknown as OptionType,
          ];
        if (isValidElement<AutoCompleteOptionProps>(item))
          return [
            {
              key: item.key ?? item.props.value,
              ...item.props,
              label: item.props.children,
            } as unknown as OptionType,
          ];
        if (item && typeof item === 'object' && 'value' in item)
          return [
            {
              value: (item as DataSourceItemObject).value,
              label: (item as DataSourceItemObject).text,
            } as unknown as OptionType,
          ];
        return [];
      });
    if (customChild) return [];
    return Children.toArray(children).flatMap((child): OptionType[] =>
      isValidElement<AutoCompleteOptionProps>(child)
        ? [
            {
              key: child.key ?? child.props.value,
              ...child.props,
              label: child.props.children,
            } as unknown as OptionType,
          ]
        : [],
    );
  }, [options, dataSource, children, customChild]);

  // ---- value ----
  const isControlled = 'value' in props;
  const [innerValue, setInnerValue] = useState(() =>
    props.defaultValue == null ? '' : String(props.defaultValue),
  );
  const text = isControlled
    ? props.value == null
      ? ''
      : String(props.value)
    : innerValue;
  const [backfillText, setBackfillText] = useState<string>();
  const lastSearch = useRef(text);

  // ---- filtering ----
  const searchConfig = typeof showSearch === 'object' ? showSearch : undefined;
  const filterOption = searchConfig?.filterOption ?? props.filterOption;
  const onSearch = searchConfig?.onSearch ?? props.onSearch;
  const filtered = useMemo(() => {
    if (!text || !filterOption) return sourceOptions;
    const upper = text.toUpperCase();
    const test =
      typeof filterOption === 'function'
        ? filterOption
        : (_: string, option?: OptionType) =>
            option?.[optionsField]
              ? includes(option[groupLabelField], upper)
              : includes(option?.[valueField], upper);
    return sourceOptions.flatMap((option): OptionType[] => {
      const group = option[optionsField] as OptionType[] | undefined;
      if (!group) return test(text, option) ? [option] : [];
      if (test(text, option)) return [option];
      const matched = group.filter((child) => test(text, child));
      return matched.length
        ? [{ ...option, [optionsField]: matched } as unknown as OptionType]
        : [];
    });
  }, [
    sourceOptions,
    text,
    filterOption,
    optionsField,
    groupLabelField,
    valueField,
  ]);

  const rows = useMemo(() => {
    const result: Row<OptionType>[] = [];
    const push = (option: OptionType, index: string, group: boolean) =>
      result.push({
        key: option.key ?? option[valueField] ?? index,
        data: option,
        value: group ? undefined : option[valueField],
        label: group ? option[groupLabelField] : option[labelField],
        group,
        disabled: !!option.disabled,
      });
    filtered.forEach((option, index) => {
      const group = option[optionsField] as OptionType[] | undefined;
      if (group) {
        push(option, `group-${index}`, true);
        group.forEach((child, childIndex) => {
          push(child, `${index}-${childIndex}`, false);
        });
      } else push(option, String(index), false);
    });
    return result;
  }, [filtered, valueField, labelField, groupLabelField, optionsField]);
  const findOption = (value: string) =>
    rows.find((row) => !row.group && String(row.value) === value)?.data;

  // ---- active option ----
  const firstEnabled = (from: number, step: 1 | -1) => {
    for (let offset = 0; offset < rows.length; offset++) {
      const index = (from + offset * step + rows.length * 2) % rows.length;
      if (!rows[index].group && !rows[index].disabled) return index;
    }
    return -1;
  };
  const [activeIndex, setActiveIndex] = useState(-1);
  const rowCount = rows.length;
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset only when the result set or query changes.
  useEffect(() => {
    setActiveIndex(defaultActiveFirstOption ? firstEnabled(0, 1) : -1);
  }, [rowCount, text, defaultActiveFirstOption]);
  const changeActive = (index: number, keyboard: boolean) => {
    setActiveIndex(index);
    const row = rows[index];
    if (!row) return;
    if (keyboard && backfill) setBackfillText(String(row.value ?? ''));
    onActive?.(row.value as ValueType);
  };

  // ---- open ----
  const openControlled = props.open !== undefined;
  const [innerOpen, setInnerOpen] = useState(!!props.defaultOpen);
  const requestedOpen = openControlled ? !!props.open : innerOpen;
  const onOpenRequest =
    onOpenChange ?? onDropdownVisibleChange ?? onPopupVisibleChange;
  const emptyContent =
    notFoundContent === undefined ? (renderPopup ? '' : null) : notFoundContent;
  const hasContent = rows.length > 0 || emptyContent != null;
  const open = requestedOpen && hasContent && !disabled;
  const setOpen = (next: boolean) => {
    if (disabled || next === requestedOpen) return;
    if (!openControlled) setInnerOpen(next);
    onOpenRequest?.(next);
  };

  // ---- changes ----
  const emitChange = (next: string, option?: OptionType) => {
    if (next === text) return;
    if (!isControlled) setInnerValue(next);
    onChange?.(next as ValueType, option);
  };
  const emitSearch = (next: string) => {
    if (next === lastSearch.current) return;
    lastSearch.current = next;
    onSearch?.(next);
  };
  const selectRow = (row: Row<OptionType> | undefined) => {
    if (!row || row.group || row.disabled) return;
    const next = row.value == null ? '' : String(row.value);
    setBackfillText(undefined);
    emitChange(next, row.data);
    lastSearch.current = next;
    onSelect?.(row.value as ValueType, row.data);
    setOpen(false);
  };

  const listRef = useRef<HTMLDivElement>(null);
  const scrollTo = useCallback<AutoCompleteRef['scrollTo']>((arg) => {
    const list = listRef.current;
    if (!list) return;
    if (typeof arg === 'number') {
      list.scrollTop = arg;
      return;
    }
    const items = list.querySelectorAll<HTMLElement>('[role="option"]');
    const item =
      arg.index !== undefined
        ? items[arg.index]
        : Array.from(items).find(
            (element) => element.dataset.value === String(arg.key),
          );
    item?.scrollIntoView?.({ block: 'nearest' });
  }, []);

  const optionId = (index: number) => `${listId}-${index}`;
  const renderMenu = () => {
    const hasGroups = rows.some((row) => row.group);
    let optionIndex = 0;
    const list = (
      <div
        ref={listRef}
        id={listId}
        role="listbox"
        data-tao-select-engine-list=""
        className={cx(classes?.popup?.list)}
        style={{ maxHeight: listHeight, ...semanticStyles?.popup?.list }}
      >
        {rows.length === 0 && emptyContent !== '' && emptyContent != null ? (
          <div data-tao-select-engine-empty="">{emptyContent}</div>
        ) : null}
        {rows.map((row, index) => {
          if (row.group)
            return (
              <div
                key={`group-${String(row.key)}`}
                role="presentation"
                data-tao-select-engine-group=""
              >
                {row.label}
              </div>
            );
          const renderIndex = optionIndex++;
          const selected = text !== '' && String(row.value) === text;
          const label = row.label ?? row.value;
          return (
            // biome-ignore lint/a11y/useKeyWithClickEvents: the combobox input owns option keyboard navigation.
            <div
              key={String(row.key)}
              id={optionId(index)}
              tabIndex={-1}
              role="option"
              aria-selected={selected}
              aria-disabled={row.disabled || undefined}
              data-value={row.value == null ? undefined : String(row.value)}
              data-tao-select-engine-option=""
              data-tao-grouped={hasGroups ? '' : undefined}
              data-highlighted={index === activeIndex ? '' : undefined}
              data-tao-selected={selected || undefined}
              data-disabled={row.disabled || undefined}
              title={
                row.data.title ??
                (typeof label === 'string' ? label : undefined)
              }
              className={cx(row.data.className, classes?.popup?.listItem)}
              style={semanticStyles?.popup?.listItem}
              onMouseMove={() => {
                if (index !== activeIndex && !row.disabled)
                  changeActive(index, false);
              }}
              onClick={() => selectRow(row)}
            >
              <span data-tao-select-engine-option-content="">
                {optionRender
                  ? optionRender(
                      {
                        label: row.label,
                        value: row.value,
                        key: row.key,
                        data: row.data,
                      },
                      { index: renderIndex },
                    )
                  : label}
              </span>
            </div>
          );
        })}
      </div>
    );
    return renderPopup ? renderPopup(list) : list;
  };

  const mergedRef = useMemo(
    () =>
      mergeRefs<AutoCompleteRef>(ref, (node) =>
        directionRef(node?.nativeElement ?? null),
      ),
    [ref, directionRef],
  );

  return (
    <SelectEngine
      ref={mergedRef}
      base={{
        ...props,
        className: cx(className, rootClassName),
        style,
        popupClassName: cx(popupClassName ?? dropdownClassName, rootClassName),
        popupStyle: { ...dropdownStyle, ...popupStyle },
        popupMatchSelectWidth:
          popupMatchSelectWidth ?? dropdownMatchSelectWidth,
      }}
      rootAttributes={{
        'data-tao-auto-complete': '',
        'data-tao-custom-input': !!customInput || undefined,
      }}
      size={size}
      variant={variant}
      status={status}
      disabled={disabled}
      direction={direction}
      classNames={classes}
      styles={semanticStyles}
      mode="combobox"
      values={[]}
      showSearch
      searchValue={backfillText ?? text}
      onSearchChange={(next, composing) => {
        setBackfillText(undefined);
        emitChange(next, findOption(next));
        if (!composing) emitSearch(next);
      }}
      open={open}
      onOpenChange={setOpen}
      onNavigate={(event) => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          const down = event.key === 'ArrowDown';
          const start =
            activeIndex < 0
              ? down
                ? 0
                : rows.length - 1
              : activeIndex + (down ? 1 : -1);
          const next = firstEnabled(start, down ? 1 : -1);
          if (next >= 0) changeActive(next, true);
        } else if (event.key === 'Enter') {
          event.preventDefault();
          selectRow(rows[activeIndex]);
        }
      }}
      activeDescendantId={activeIndex >= 0 ? optionId(activeIndex) : undefined}
      popupId={listId}
      popupRole="listbox"
      clear={selectAllowClear(allowClear, clearIcon)}
      onClear={() => {
        onClear?.();
        setBackfillText(undefined);
        emitChange('');
        emitSearch('');
      }}
      suffix={
        suffix !== undefined
          ? renderEngineNode(suffix)
          : renderEngineNode(suffixIcon)
      }
      popup={<PopupMenu render={renderMenu} />}
      customInput={customInput}
      scrollTo={scrollTo}
    />
  );
}

const AutoCompleteComponent = forwardRef(InternalAutoComplete) as <
  ValueType = string,
  OptionType extends BaseOptionType = DefaultOptionType,
>(
  props: AutoCompleteProps<ValueType, OptionType> &
    RefAttributes<AutoCompleteRef>,
) => ReactElement;
export const AutoComplete = Object.assign(AutoCompleteComponent, {
  Option: AutoCompleteOptionElement,
});
