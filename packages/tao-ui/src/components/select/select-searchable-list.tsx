import { type ReactNode, useLayoutEffect, useMemo, useRef } from 'react';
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

export function SearchableSelectList({
  id,
  options,
  resultCount,
  searchableOptions,
  activeValue,
  selectedValues,
  multiple,
  disabled,
  maxCountReached,
  listHeight,
  notFoundContent,
  optionRender,
  optionLabelWrap,
  classNames,
  styles,
  onActiveIndexChange,
  onValueChange,
  onClose,
}: SearchableSelectListProps) {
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
  const viewport = useRef<HTMLDivElement>(null);
  const highlight = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (activeValue !== undefined && viewport.current && highlight.current)
      scrollToRow(viewport.current, highlight.current);
  }, [activeValue]);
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
        ref={activeValue === option.value ? highlight : undefined}
        id={`${id}-option-${encodeURIComponent(option.value)}`}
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
        data-highlighted={activeValue === option.value ? '' : undefined}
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

  return (
    <div
      ref={viewport}
      id={id}
      role="listbox"
      aria-multiselectable={multiple || undefined}
      data-tao-select-viewport=""
      style={{ maxHeight: listHeight }}
    >
      {resultCount > 0 ? (
        renderTree(options)
      ) : (
        <div
          data-tao-select-empty=""
          className={cx(classNames?.empty)}
          style={styles?.empty}
        >
          {notFoundContent}
        </div>
      )}
    </div>
  );
}
