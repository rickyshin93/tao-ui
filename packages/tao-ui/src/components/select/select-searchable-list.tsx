import { memo, type ReactNode, useLayoutEffect, useMemo, useRef } from 'react';
import { cx } from '../../utils/semantic';
import { scrollToRow } from '../tree/scroll-to-row';
import { CheckIcon } from './select-icons';
import type { SelectOption, SelectProps } from './select-types';

interface SearchableSelectListProps {
  id: string;
  options: SelectOption[];
  resultCount: number;
  searchableOptions: SelectOption[];
  activeValue?: string;
  selectedValues: string[];
  multiple: boolean;
  disabled?: boolean;
  maxCountReached: boolean;
  listHeight: number;
  notFoundContent: ReactNode;
  optionRender?: SelectProps['optionRender'];
  optionLabelWrap?: boolean;
  classNames?: SelectProps['classNames'];
  styles?: SelectProps['styles'];
  onActiveIndexChange: (index: number) => void;
  onValueChange: (value: string) => void;
  onClose: () => void;
}

export function searchOptionId(listId: string, value: string) {
  return `${listId}-option-${encodeURIComponent(value)}`;
}

export function SearchableSelectList({
  activeValue,
  listHeight,
  ...props
}: SearchableSelectListProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const highlight = useRef<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    const list = viewport.current!;
    const next =
      activeValue === undefined
        ? null
        : list.querySelector<HTMLButtonElement>(
            `#${CSS.escape(searchOptionId(props.id, activeValue))}`,
          );
    if (next === highlight.current) return;
    highlight.current?.removeAttribute('data-highlighted');
    highlight.current = next;
    if (next) {
      next.setAttribute('data-highlighted', '');
      scrollToRow(list, next);
    }
  });
  return (
    <div
      ref={viewport}
      id={props.id}
      role="listbox"
      aria-multiselectable={props.multiple || undefined}
      data-tao-select-viewport=""
      style={{ maxHeight: listHeight }}
    >
      <SearchOptions {...props} />
    </div>
  );
}

const SearchOptions = memo(function SearchOptions({
  id,
  options,
  resultCount,
  searchableOptions,
  selectedValues,
  multiple,
  disabled,
  maxCountReached,
  notFoundContent,
  optionRender,
  optionLabelWrap,
  classNames,
  styles,
  onActiveIndexChange,
  onValueChange,
  onClose,
}: Omit<SearchableSelectListProps, 'activeValue' | 'listHeight'>) {
  const indexByValue = useMemo(() => {
    const index = new Map<string, number>();
    searchableOptions.forEach((option, position) => {
      const value = option.value;
      if (!index.has(value)) index.set(value, position);
    });
    return index;
  }, [searchableOptions]);
  const selectedValueSet = useMemo(
    () => new Set(selectedValues),
    [selectedValues],
  );
  let itemIndex = 0;

  const renderItem = (option: SelectOption): ReactNode => {
    const renderIndex = itemIndex++;
    const optionIndex = indexByValue.get(option.value);
    const isSelected = selectedValueSet.has(option.value);
    const isDisabled =
      disabled || option.disabled || (maxCountReached && !isSelected);

    return (
      <button
        key={option.value}
        id={searchOptionId(id, option.value)}
        type="button"
        role="option"
        aria-selected={isSelected}
        disabled={isDisabled}
        data-disabled={isDisabled || undefined}
        data-tao-select-item=""
        data-tao-label-wrap={optionLabelWrap || undefined}
        data-tao-selected={multiple && isSelected ? '' : undefined}
        data-tao-has-desc={option.description != null || undefined}
        data-state={isSelected ? 'checked' : 'unchecked'}
        className={cx(classNames?.item)}
        style={styles?.item}
        onPointerDown={(event) => event.preventDefault()}
        onMouseDown={(event) => event.preventDefault()}
        onMouseMove={() => {
          if (optionIndex !== undefined) onActiveIndexChange(optionIndex);
        }}
        onClick={() => {
          if (isDisabled) return;
          onValueChange(option.value);
          if (!multiple) onClose();
        }}
      >
        {optionRender ? (
          optionRender(option, { index: renderIndex })
        ) : (
          <>
            {option.icon != null && (
              <span
                data-tao-select-item-icon=""
                className={cx(classNames?.itemIcon)}
                style={styles?.itemIcon}
              >
                {option.icon}
              </span>
            )}
            <span
              data-tao-select-item-main=""
              className={cx(classNames?.itemLabel)}
              style={styles?.itemLabel}
            >
              <span data-tao-select-item-label="">{option.label}</span>
              {option.description != null && (
                <span
                  data-tao-select-item-desc=""
                  className={cx(classNames?.itemDesc)}
                  style={styles?.itemDesc}
                >
                  {option.description}
                </span>
              )}
            </span>
          </>
        )}
        {(isSelected || optionLabelWrap) && (
          <span data-tao-select-check="">
            <CheckIcon />
          </span>
        )}
      </button>
    );
  };

  const renderTree = (items: SelectOption[]): ReactNode =>
    items.map((option) =>
      option.options ? (
        <fieldset
          key={option.value}
          data-tao-select-group=""
          className={cx(classNames?.group)}
          style={styles?.group}
        >
          <legend
            data-tao-select-group-label=""
            className={cx(classNames?.groupLabel)}
            style={styles?.groupLabel}
          >
            {option.label}
          </legend>
          {renderTree(option.options)}
        </fieldset>
      ) : (
        renderItem(option)
      ),
    );

  return resultCount > 0 ? (
    renderTree(options)
  ) : (
    <div
      data-tao-select-empty=""
      className={cx(classNames?.empty)}
      style={styles?.empty}
    >
      {notFoundContent}
    </div>
  );
});
