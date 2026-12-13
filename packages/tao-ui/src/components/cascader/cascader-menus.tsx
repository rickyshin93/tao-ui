import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type UIEventHandler,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { cx } from '../../utils/semantic';
import {
  type FilledCascaderFieldNames,
  isLeafOption,
  type SingleValueType,
  searchPathOf,
  toPathKey,
  toPathOptions,
} from './cascader-model';

type Option = Record<string, unknown>;
const EMPTY = '__EMPTY__';

export interface CascaderMenusOptions {
  options: Option[];
  searchOptions: Option[];
  searchValue: string;
  fields: FilledCascaderFieldNames;
  checkedKeys: Set<string>;
  halfKeys: Set<string>;
  /** First checked path; single mode opens the menus along it. */
  firstValue?: SingleValueType;
  multiple: boolean;
  checkable?: ReactNode;
  changeOnSelect?: boolean;
  expandTrigger?: 'click' | 'hover';
  expandIcon?: ReactNode;
  loadingIcon?: ReactNode;
  loadData?: (selectedOptions: never[]) => void;
  open: boolean;
  disabled?: boolean;
  notFoundContent?: ReactNode;
  optionRender?: (option: never) => ReactNode;
  onScroll?: UIEventHandler<HTMLDivElement>;
  listClassName?: string;
  listStyle?: CSSProperties;
  itemClassName?: string;
  itemStyle?: CSSProperties;
  columnStyle?: CSSProperties;
  idPrefix: string;
  direction: 'ltr' | 'rtl';
  onSelect: (path: SingleValueType) => void;
  toggleOpen: (open: boolean) => void;
}

function scrollIntoParent(element: HTMLElement) {
  const parent = element.parentElement;
  if (!parent) return;
  const top = element.offsetTop - parent.offsetTop;
  if (top < parent.scrollTop) parent.scrollTo?.({ top });
  else if (top + element.offsetHeight > parent.scrollTop + parent.offsetHeight)
    parent.scrollTo?.({
      top: top + element.offsetHeight - parent.offsetHeight,
    });
}

/** Column menus and keyboard navigation shared by Cascader and its Panel. */
export function useCascaderMenus(props: CascaderMenusOptions) {
  const {
    options,
    searchOptions,
    searchValue,
    fields,
    checkedKeys,
    halfKeys,
    firstValue,
    multiple,
    checkable,
    changeOnSelect,
    expandTrigger,
    loadData,
    open,
    disabled,
    direction,
    onSelect,
    toggleOpen,
  } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeCells, setActiveCells] = useState<(string | number)[]>([]);
  const [loading, setLoading] = useState<SingleValueType[]>([]);
  const loadingKeySet = useMemo(
    () => new Set(loading.map(toPathKey)),
    [loading],
  );
  const firstKey = firstValue ? toPathKey(firstValue) : '';

  // biome-ignore lint/correctness/useExhaustiveDependencies: single mode re-opens along the selected path.
  useEffect(() => {
    if (!multiple) setActiveCells(firstValue ?? []);
  }, [open, firstKey]);

  useEffect(() => {
    if (!loading.length) return;
    const settled = loading.filter((path) => {
      const last = toPathOptions(path, options, fields).at(-1)?.option;
      return (
        !last ||
        !!(last[fields.children] as Option[] | undefined)?.length ||
        isLeafOption(last, fields)
      );
    });
    if (settled.length)
      setLoading((keys) => keys.filter((key) => !settled.includes(key)));
  }, [options, loading, fields]);

  const list = searchValue ? searchOptions : options;
  const fullPathOf = (option: Option, prev: readonly (string | number)[]) => {
    const searchPath = searchPathOf(option);
    return searchPath
      ? searchPath.map((item) => item[fields.value] as string | number)
      : [...prev, option[fields.value] as string | number];
  };
  const cellOf = (option: Option) => {
    const searchPath = searchPathOf(option);
    return searchPath
      ? toPathKey(searchPath.map((item) => item[fields.value]))
      : (option[fields.value] as string | number);
  };

  // Columns along the active path, and the column holding the active cell.
  const columns: Option[][] = [list];
  let current = list;
  let validCells: (string | number)[] = [];
  let lastOptions = list;
  let lastIndex = -1;
  for (const cell of activeCells) {
    const index = current.findIndex((option) => cellOf(option) === cell);
    if (index === -1 || current[index].disabled) break;
    validCells = [...validCells, cell];
    lastOptions = current;
    lastIndex = index;
    const children = current[index][fields.children] as Option[] | undefined;
    if (!children?.length) {
      current = [];
      continue;
    }
    columns.push(children);
    current = children;
  }

  const isSelectable = (option: Option) =>
    !disabled &&
    !option.disabled &&
    !(multiple && option.disableCheckbox) &&
    (isLeafOption(option, fields) || !!changeOnSelect || multiple);

  const openPath = (path: (string | number)[]) => {
    setActiveCells(path);
    if (!loadData || searchValue) return;
    const pathOptions = toPathOptions(path, options, fields).map(
      (item) => item.option,
    );
    const last = pathOptions.at(-1);
    if (
      last &&
      !isLeafOption(last, fields) &&
      !(last[fields.children] as Option[] | undefined)?.length &&
      !loading.some((pending) => toPathKey(pending) === toPathKey(path))
    ) {
      setLoading((keys) => [...keys, path as SingleValueType]);
      loadData(pathOptions as never[]);
    }
  };
  const selectPath = (
    path: SingleValueType,
    leaf: boolean,
    fromKeyboard = false,
  ) => {
    onSelect(path);
    if (
      !multiple &&
      (leaf || (changeOnSelect && (expandTrigger === 'hover' || fromKeyboard)))
    )
      toggleOpen(false);
  };

  const offset = (step: number) => {
    const length = lastOptions.length;
    let index = lastIndex === -1 && step < 0 ? length : lastIndex;
    for (let i = 0; i < length; i += 1) {
      index = (index + step + length) % length;
      const option = lastOptions[index];
      if (option && !option.disabled) {
        setActiveCells([...validCells.slice(0, -1), cellOf(option)]);
        return;
      }
    }
  };
  const prevColumn = () => {
    if (validCells.length > 1) setActiveCells(validCells.slice(0, -1));
    else toggleOpen(false);
  };
  const nextColumn = () => {
    const children = (lastOptions[lastIndex]?.[fields.children] ??
      []) as Option[];
    const next = children.find((option) => !option.disabled);
    if (next)
      setActiveCells([...validCells, next[fields.value] as string | number]);
    else if (
      validCells.length &&
      !children.length &&
      !lastOptions[lastIndex].disabled
    )
      openPath(validCells);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const rtl = direction === 'rtl';
    switch (event.key) {
      case 'ArrowUp':
      case 'ArrowDown':
        event.preventDefault();
        offset(event.key === 'ArrowUp' ? -1 : 1);
        break;
      case 'ArrowLeft':
        if (!searchValue) (rtl ? nextColumn : prevColumn)();
        break;
      case 'ArrowRight':
        if (!searchValue) (rtl ? prevColumn : nextColumn)();
        break;
      case 'Backspace':
        if (!searchValue) prevColumn();
        break;
      case 'Enter': {
        event.preventDefault();
        if (!validCells.length) break;
        const option = lastOptions[lastIndex];
        const searchPath = option && searchPathOf(option);
        const target = searchPath?.at(-1) ?? option;
        const path = searchPath
          ? searchPath.map((item) => item[fields.value] as string | number)
          : validCells;
        if (target && !option.disabled && isSelectable(target))
          selectPath(path, isLeafOption(target, fields), true);
        break;
      }
    }
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll follows the active path.
  useEffect(() => {
    for (const element of containerRef.current?.querySelectorAll<HTMLElement>(
      '[data-tao-active]',
    ) ?? [])
      scrollIntoParent(element);
  }, [toPathKey(activeCells), searchValue]);

  const idOf = (key: string) => `${props.idPrefix}-${encodeURIComponent(key)}`;
  const isEmpty = !columns[0].length;
  const shown: Option[][] = isEmpty
    ? [[{ [fields.value]: EMPTY, disabled: true }]]
    : columns;
  const showCheckbox = !isEmpty && multiple;
  const customCheckbox = typeof checkable === 'boolean' ? null : checkable;
  const hoverOpen = expandTrigger === 'hover';

  const renderOption = (
    option: Option,
    prev: (string | number)[],
    activeValue: string | number | undefined,
  ) => {
    const value = option[fields.value] as string | number;
    const empty = isEmpty && value === EMPTY;
    const label = empty
      ? props.notFoundContent
      : (option[fields.label] as ReactNode);
    const leaf = isLeafOption(option, fields);
    const fullPath = fullPathOf(option, prev);
    const key = toPathKey(fullPath);
    const isLoading = loadingKeySet.has(key);
    const checked = checkedKeys.has(key);
    const halfChecked = halfKeys.has(key);
    const optionDisabled = disabled || !!option.disabled;
    const disableCheckbox = multiple && !!option.disableCheckbox;
    const active = activeValue === cellOf(option);
    const title =
      typeof option.title === 'string'
        ? option.title
        : typeof label === 'string'
          ? label
          : undefined;
    const openThis = () => {
      if (optionDisabled) return;
      if (searchValue) setActiveCells([key]);
      else openPath(hoverOpen && leaf ? fullPath.slice(0, -1) : fullPath);
    };
    const selectThis = () => {
      if (isSelectable(option) && !optionDisabled) selectPath(fullPath, leaf);
    };
    return (
      // biome-ignore lint/a11y/useKeyWithClickEvents: keyboard input stays on the combobox and uses aria-activedescendant.
      <div
        key={key}
        id={idOf(key)}
        role="menuitemcheckbox"
        aria-checked={checked}
        aria-disabled={optionDisabled || (leaf && disableCheckbox) || undefined}
        tabIndex={-1}
        title={title}
        data-tao-cascader-option=""
        data-tao-active={active || undefined}
        data-tao-expand={!leaf || undefined}
        data-tao-loading={isLoading || undefined}
        data-disabled={optionDisabled || undefined}
        className={cx(props.itemClassName)}
        style={{ ...props.columnStyle, ...props.itemStyle }}
        onClick={() => {
          openThis();
          if (!showCheckbox || leaf) selectThis();
        }}
        onDoubleClick={() => {
          if (changeOnSelect) toggleOpen(false);
        }}
        onMouseEnter={() => {
          if (hoverOpen) openThis();
        }}
        onMouseDown={(event) => event.preventDefault()}
      >
        {showCheckbox && (
          // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: the option row exposes the checked state.
          <span
            data-tao-cascader-checkbox=""
            data-tao-checked={checked || undefined}
            data-tao-indeterminate={(!checked && halfChecked) || undefined}
            data-disabled={optionDisabled || disableCheckbox || undefined}
            onClick={(event) => {
              if (disableCheckbox) return;
              event.stopPropagation();
              selectThis();
            }}
          >
            {customCheckbox}
          </span>
        )}
        <div data-tao-cascader-option-content="">
          {props.optionRender && !empty
            ? props.optionRender(option as never)
            : label}
        </div>
        {!isLoading && props.expandIcon != null && !leaf && (
          <div data-tao-cascader-option-expand-icon="">{props.expandIcon}</div>
        )}
        {isLoading && props.loadingIcon != null && (
          <div data-tao-cascader-option-loading-icon="">
            {props.loadingIcon}
          </div>
        )}
      </div>
    );
  };

  const menus = open ? (
    <div
      ref={containerRef}
      data-tao-cascader-menus=""
      data-tao-empty={isEmpty || undefined}
    >
      {shown.map((column, index) => {
        const prev = validCells.slice(0, index);
        return (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: columns are positional.
            key={index}
            role="menu"
            onScroll={props.onScroll}
            data-tao-cascader-menu=""
            className={cx(props.listClassName)}
            style={props.listStyle}
          >
            {column.map((option) =>
              renderOption(option, prev, activeCells[index]),
            )}
          </div>
        );
      })}
    </div>
  ) : (
    <div
      ref={containerRef}
      data-tao-cascader-menus=""
      data-tao-empty={isEmpty || undefined}
    />
  );

  const activeKey =
    validCells.length && lastOptions[lastIndex]
      ? toPathKey(fullPathOf(lastOptions[lastIndex], validCells.slice(0, -1)))
      : undefined;
  return {
    menus,
    onKeyDown,
    activeId: activeKey === undefined ? undefined : idOf(activeKey),
    isEmpty,
  };
}
