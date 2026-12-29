import * as Popover from '@radix-ui/react-popover';
import * as RadixSelect from '@radix-ui/react-select';
import {
  type CSSProperties,
  type ForwardedRef,
  forwardRef,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTaoConfig, useTaoDirection } from '../../provider/tao-context';
import { TaoPortalScope } from '../../provider/tao-provider';
import { fieldBlur } from '../../utils/field-blur';
import { mergeRefs, useCommittedRef } from '../../utils/refs';
import { cx } from '../../utils/semantic';
import { useNativeFormReset } from '../../utils/use-native-form-reset';
import { MobileSelectDrawer } from './mobile-select';
import { PopupMenu } from './popup-menu';
import {
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  LoadingIcon,
  SearchIcon,
} from './select-icons';
import { defaultFilter, filterTree, flattenLeafOptions } from './select-model';
import { SearchableSelectList, searchOptionId } from './select-searchable-list';
import { SelectTags } from './select-tags';
import { useSelectSelection } from './use-select-selection';
import '../../theme/control.css';
import './select.css';
import { useXsBreakpoint } from '../../utils/breakpoint';
import type {
  SelectOption,
  SelectPlacement,
  SelectProps,
  SelectRef,
} from './select-types';

export type {
  SelectOption,
  SelectPlacement,
  SelectProps,
  SelectRef,
  SelectSemanticPart,
  TagRenderProps,
} from './select-types';

const PLACEMENT_MAP: Record<
  SelectPlacement,
  { side: 'top' | 'bottom'; align: 'start' | 'end' }
> = {
  bottomLeft: { side: 'bottom', align: 'start' },
  bottomRight: { side: 'bottom', align: 'end' },
  topLeft: { side: 'top', align: 'start' },
  topRight: { side: 'top', align: 'end' },
};

export const Select = forwardRef(function Select(
  props: SelectProps,
  ref: ForwardedRef<SelectRef>,
) {
  const {
    options,
    mode,
    placeholder,
    size,
    variant,
    disabled,
    status,
    showSearch,
    filterOption,
    searchValue: searchValueProp,
    onSearch,
    allowClear,
    loading,
    loadingIcon,
    notFoundContent: notFoundContentProp,
    prefix,
    suffixIcon,
    removeIcon,
    autoFocus,
    id,
    name,
    open: openProp,
    defaultOpen,
    onOpenChange,
    placement,
    popupMatchSelectWidth = true,
    listHeight = 256,
    getPopupContainer,
    optionRender,
    optionLabelWrap = false,
    labelRender,
    popupRender,
    tagRender,
    maxTagCount,
    maxTagPlaceholder,
    maxTagTextLength,
    maxCount,
    autoClearSearchValue = true,
    tokenSeparators,
    hideSelected,
    mobile,
    className,
    style,
    classNames,
    styles,
  } = props;

  const ctx = useTaoConfig();
  const notFoundContent =
    notFoundContentProp === undefined
      ? ctx.locale.noResults
      : notFoundContentProp;
  const resolvedSize = size ?? ctx.size;
  const resolvedVariant = variant ?? ctx.variant;
  const resolvedDisabled = disabled ?? ctx.disabled;
  const xs = useXsBreakpoint(mobile === undefined);
  const requestedMobile = mobile ?? xs;
  const isOpenControlled = openProp !== undefined;
  const [openInternal, setOpenInternal] = useState(defaultOpen ?? false);
  const requestedOpen = isOpenControlled ? openProp : openInternal;
  const latestRequestedOpen = useCommittedRef(requestedOpen);
  // Preserve the active editing surface until it closes, including its draft and focus.
  const [mobilePresentation, setMobilePresentation] = useState(requestedMobile);
  if (
    (!requestedOpen || mobilePresentation === undefined) &&
    mobilePresentation !== requestedMobile
  ) {
    setMobilePresentation(requestedMobile);
  }
  const isMobile =
    (requestedOpen ? mobilePresentation : requestedMobile) ?? false;

  const triggerRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const triggerBlur = fieldBlur(props.onBlur, () => popupRef.current);
  const popupBlur = fieldBlur(props.onBlur, () => triggerRef.current);
  const [direction, directionRef] = useTaoDirection(props.direction);
  const mergedTriggerRef = useMemo(
    () => mergeRefs(triggerRef, directionRef),
    [directionRef],
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const searchListboxId = useId();

  const isMultiple = mode === 'multiple' || mode === 'tags';
  const hasInlineSearch = !!showSearch && !isMobile;
  // React auto-focuses only native controls, not the div triggers.
  const autoFocusTrigger = useRef(
    autoFocus && !hasInlineSearch && !resolvedDisabled,
  );
  useEffect(() => {
    if (autoFocusTrigger.current) triggerRef.current?.focus();
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      focus: () =>
        (hasInlineSearch ? inputRef.current : triggerRef.current)?.focus(),
      blur: () =>
        (hasInlineSearch ? inputRef.current : triggerRef.current)?.blur(),
      get nativeElement() {
        return hasInlineSearch ? inputRef.current : triggerRef.current;
      },
    }),
    [hasInlineSearch],
  );

  const {
    value,
    valueArray,
    selectedValueSet,
    selectedOption,
    selectedOptions,
    select: selectValue,
    addTokens,
    remove: removeValue,
    commit: handleMultiChange,
    clear: clearValue,
    reset: resetSelection,
  } = useSelectSelection(props, resolvedDisabled);

  // search (controlled / uncontrolled)
  const isSearchControlled = searchValueProp !== undefined;
  const [searchInternal, setSearchInternal] = useState('');
  const composingRef = useRef(false);
  useNativeFormReset(
    () => triggerRef.current?.closest('form'),
    () => {
      composingRef.current = false;
      resetSelection();
      if (!isSearchControlled) setSearchInternal('');
      if (!isOpenControlled) setOpenInternal(false);
    },
  );
  const search = isSearchControlled ? searchValueProp : searchInternal;
  const [activeSearch, setActiveSearch] = useState<{
    index: number;
    value?: string;
  }>(() => ({ index: 0, value: isMultiple ? undefined : (value as string) }));
  const [previousOpen, setPreviousOpen] = useState(requestedOpen);
  const [previousValue, setPreviousValue] = useState(value);
  if (
    previousOpen !== requestedOpen ||
    (!isMultiple && previousValue !== value)
  ) {
    if (previousOpen !== requestedOpen && !requestedOpen && !isSearchControlled)
      setSearchInternal('');
    setPreviousOpen(requestedOpen);
    setPreviousValue(value);
    // The next session starts on the current single value.
    if (!requestedOpen && !isMultiple)
      setActiveSearch({ index: 0, value: value as string | undefined });
  }
  const isComposingKey = useCallback(
    (event: KeyboardEvent) =>
      composingRef.current || event.isComposing || event.keyCode === 229,
    [],
  );
  const handleEscapeKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (isComposingKey(event)) event.preventDefault();
    },
    [isComposingKey],
  );

  // Prevents Radix from auto-closing the dropdown after a multi-select toggle.
  const suppressCloseRef = useRef(false);
  const repeatedOptionRef = useRef<string | undefined>(undefined);
  const interactedOutsideRef = useRef(false);

  const clearAfterSelection = useCallback(() => {
    if (isMultiple && autoClearSearchValue && !isSearchControlled)
      setSearchInternal('');
  }, [isMultiple, autoClearSearchValue, isSearchControlled]);

  const handleValueChange = useCallback(
    (next: string) => {
      if (resolvedDisabled) return;
      if (isMultiple && !hasInlineSearch) suppressCloseRef.current = true;
      if (!selectValue(next)) return;
      clearAfterSelection();
    },
    [
      isMultiple,
      hasInlineSearch,
      resolvedDisabled,
      selectValue,
      clearAfterSelection,
    ],
  );

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (next && resolvedDisabled) return;
      if (!next && repeatedOptionRef.current !== undefined) {
        const selected = repeatedOptionRef.current;
        repeatedOptionRef.current = undefined;
        handleValueChange(selected);
      }
      // In multi mode, suppress the auto-close that Radix fires after selection.
      if (isMultiple && !hasInlineSearch && !next && suppressCloseRef.current) {
        suppressCloseRef.current = false;
        return;
      }
      suppressCloseRef.current = false;
      if (next) interactedOutsideRef.current = false;
      if (!isOpenControlled) setOpenInternal(next);
      if (!next && isMobile) {
        setTimeout(() => {
          if (!latestRequestedOpen.current)
            (inputRef.current ?? triggerRef.current)?.focus();
        }, 0);
      }
      if (next && hasInlineSearch) inputRef.current?.focus();
      onOpenChange?.(next);
    },
    [
      handleValueChange,
      isMultiple,
      hasInlineSearch,
      isOpenControlled,
      onOpenChange,
      resolvedDisabled,
      isMobile,
      latestRequestedOpen,
    ],
  );

  const handleSearchChange = useCallback(
    (v: string) => {
      if (!isSearchControlled) setSearchInternal(v);
      onSearch?.(v);
    },
    [isSearchControlled, onSearch],
  );

  // Token separator handling for search input
  const handleSearchKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (isComposingKey(e.nativeEvent)) return;
      if (!isMultiple || !tokenSeparators || tokenSeparators.length === 0)
        return;
      const value = (e.target as HTMLInputElement).value;
      // Only Enter or a typed separator commits; other keys must keep editing.
      const separatorKey = tokenSeparators.includes(e.key);
      if (
        !separatorKey &&
        (e.key !== 'Enter' ||
          !tokenSeparators.some((s) => s && value.includes(s)))
      )
        return;
      const added = addTokens(value);
      if (added || !separatorKey) e.preventDefault();
      if (added) clearAfterSelection();
    },
    [
      isMultiple,
      tokenSeparators,
      addTokens,
      clearAfterSelection,
      isComposingKey,
    ],
  );

  const handleClear = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      clearValue();
    },
    [clearValue],
  );

  // Remove a single tag
  const handleRemoveTag = useCallback(
    (removedValue: string, e: React.SyntheticEvent) => {
      e.stopPropagation();
      e.preventDefault();
      removeValue(removedValue);
      // The focused remove control unmounts; keep keyboard focus in the Select.
      if (e.type === 'keydown')
        (inputRef.current ?? triggerRef.current)?.focus();
    },
    [removeValue],
  );

  const filteredOptions = useMemo(() => {
    let opts = options;
    if (hideSelected && isMultiple && valueArray.length > 0) {
      const filterSelected = (list: SelectOption[]): SelectOption[] => {
        const result: SelectOption[] = [];
        for (const o of list) {
          if (o.options) {
            const kids = filterSelected(o.options);
            if (kids.length) result.push({ ...o, options: kids });
          } else if (!selectedValueSet.has(o.value)) {
            result.push(o);
          }
        }
        return result;
      };
      opts = filterSelected(opts);
    }
    if (!showSearch || !search) return opts;
    const fn = filterOption ?? defaultFilter;
    return filterTree(opts, fn, search);
  }, [
    options,
    search,
    showSearch,
    filterOption,
    hideSelected,
    isMultiple,
    selectedValueSet,
    valueArray.length,
  ]);
  const filteredFlatOptions = useMemo(
    () => flattenLeafOptions(filteredOptions),
    [filteredOptions],
  );

  const suppressEmptyTagsPopup =
    hasInlineSearch &&
    mode === 'tags' &&
    filteredFlatOptions.length === 0 &&
    !notFoundContent &&
    !loading &&
    !popupRender;
  const open = requestedOpen && !suppressEmptyTagsPopup;

  const overMaxCount =
    isMultiple && maxCount != null && valueArray.length >= maxCount;
  const searchableOptions = useMemo(
    () =>
      hasInlineSearch
        ? filteredFlatOptions.filter(
            (option) =>
              !resolvedDisabled &&
              !option.disabled &&
              (!overMaxCount || selectedValueSet.has(option.value)),
          )
        : [],
    [
      hasInlineSearch,
      filteredFlatOptions,
      resolvedDisabled,
      overMaxCount,
      selectedValueSet,
    ],
  );

  const setActiveSearchIndex = useCallback(
    (index: number) => {
      const value = searchableOptions[index]?.value;
      setActiveSearch((current) =>
        current.index === index && current.value === value
          ? current
          : { index, value },
      );
    },
    [searchableOptions],
  );
  const closeSearch = useCallback(
    () => handleOpenChange(false),
    [handleOpenChange],
  );

  const allowClearEnabled = !!allowClear;
  const clearIcon = (typeof allowClear === 'object' &&
    allowClear.clearIcon) || <CloseIcon />;
  const showClearBtn =
    allowClearEnabled &&
    (isMultiple ? selectedOptions.some((option) => !option.disabled) : !!value) &&
    !resolvedDisabled;

  const statusProps = {
    'data-tao-error': status === 'error' || undefined,
    'data-tao-warning': status === 'warning' || undefined,
  };
  const ariaProps = {
    'aria-label': props['aria-label'],
    'aria-labelledby': props['aria-labelledby'],
    'aria-describedby': props['aria-describedby'],
    'aria-errormessage': props['aria-errormessage'],
    'aria-invalid': status === 'error' ? true : props['aria-invalid'],
    'aria-required': props['aria-required'],
  };

  const tags = isMultiple ? (
    <SelectTags
      options={selectedOptions}
      disabled={!!resolvedDisabled}
      maxTagCount={maxTagCount}
      maxTagPlaceholder={maxTagPlaceholder}
      maxTagTextLength={maxTagTextLength}
      removeIcon={removeIcon}
      tagRender={tagRender}
      classNames={classNames}
      styles={styles}
      onRemove={handleRemoveTag}
    />
  ) : null;

  const trailingIcons = (
    <span
      data-tao-select-icons=""
      data-tao-clearable={showClearBtn || undefined}
    >
      {loading ? (
        <span data-tao-select-icon="" data-tao-select-loading-slot="">
          {loadingIcon ?? <LoadingIcon />}
        </span>
      ) : showClearBtn ? (
        <>
          {/* biome-ignore lint/a11y/useSemanticElements: inside Radix button trigger; nesting a button here would be invalid HTML. */}
          <span
            data-tao-select-clear=""
            className={cx(classNames?.clear)}
            style={styles?.clear}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={handleClear}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                clearValue();
              }
            }}
            role="button"
            tabIndex={0}
            aria-label={ctx.locale.clear}
          >
            {clearIcon}
          </span>
          <span
            data-tao-select-icon=""
            data-tao-custom-suffix={suffixIcon != null || undefined}
            className={cx(classNames?.suffix)}
            style={styles?.suffix}
          >
            {suffixIcon ?? <ChevronDownIcon />}
          </span>
        </>
      ) : (
        <span
          data-tao-select-icon=""
          data-tao-custom-suffix={suffixIcon != null || undefined}
          className={cx(classNames?.suffix)}
          style={styles?.suffix}
        >
          {suffixIcon ?? <ChevronDownIcon />}
        </span>
      )}
    </span>
  );

  const searchableTrailingIcons = (
    <span
      data-tao-select-icons=""
      data-tao-clearable={showClearBtn || undefined}
    >
      {loading ? (
        <span data-tao-select-icon="" data-tao-select-loading-slot="">
          {loadingIcon ?? <LoadingIcon />}
        </span>
      ) : (
        <>
          {showClearBtn && (
            <button
              type="button"
              data-tao-select-clear=""
              className={cx(classNames?.clear)}
              style={styles?.clear}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={handleClear}
              aria-label={ctx.locale.clear}
            >
              {clearIcon}
            </button>
          )}
          <span
            data-tao-select-icon=""
            data-tao-custom-suffix={suffixIcon != null || undefined}
            className={cx(classNames?.suffix)}
            style={styles?.suffix}
          >
            {suffixIcon ?? <ChevronDownIcon />}
          </span>
        </>
      )}
    </span>
  );

  const hiddenInputs =
    name &&
    (isMultiple ? (
      valueArray.map((item) => (
        <input
          key={item}
          type="hidden"
          name={name}
          value={item}
          disabled={resolvedDisabled}
        />
      ))
    ) : (
      <input
        type="hidden"
        name={name}
        value={(value as string) ?? ''}
        disabled={resolvedDisabled}
      />
    ));

  // ---- Mobile: custom trigger + Drawer ----
  if (isMobile) {
    return (
      <>
        {/* biome-ignore lint/a11y/useSemanticElements: this custom trigger contains removable tags, so it cannot be a native button. */}
        <div
          ref={mergedTriggerRef}
          onBlur={open ? undefined : props.onBlur}
          id={id}
          data-tao-control=""
          dir={direction}
          data-tao-select=""
          data-tao-multiple={isMultiple || undefined}
          data-tao-size={resolvedSize}
          data-tao-variant={resolvedVariant}
          data-tao-disabled={resolvedDisabled || undefined}
          {...statusProps}
          role="button"
          tabIndex={resolvedDisabled ? undefined : 0}
          {...ariaProps}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-disabled={resolvedDisabled || undefined}
          data-disabled={resolvedDisabled || undefined}
          className={cx(classNames?.root, className)}
          style={{ ...styles?.root, ...style }}
          onClick={() => handleOpenChange(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleOpenChange(true);
            }
          }}
        >
          {prefix != null && (
            <span
              data-tao-select-prefix=""
              className={cx(classNames?.prefix)}
              style={styles?.prefix}
            >
              {prefix}
            </span>
          )}
          {isMultiple ? (
            <span
              data-tao-select-values=""
              className={cx(classNames?.values)}
              style={styles?.values}
            >
              {selectedOptions.length > 0 ? (
                tags
              ) : (
                <span
                  data-tao-select-placeholder=""
                  className={cx(classNames?.placeholder)}
                  style={styles?.placeholder}
                >
                  {placeholder}
                </span>
              )}
            </span>
          ) : (
            <>
              {selectedOption?.icon != null && (
                <span data-tao-select-value-icon="">{selectedOption.icon}</span>
              )}
              {selectedOption && labelRender ? (
                <span data-tao-select-value="">
                  {labelRender(selectedOption)}
                </span>
              ) : selectedOption ? (
                <span data-tao-select-value="">{selectedOption.label}</span>
              ) : (
                <span
                  data-tao-select-placeholder=""
                  className={cx(classNames?.placeholder)}
                  style={styles?.placeholder}
                >
                  {placeholder}
                </span>
              )}
            </>
          )}
          {trailingIcons}
        </div>
        {hiddenInputs}
        <MobileSelectDrawer
          getForm={() => triggerRef.current?.closest('form')}
          direction={direction}
          mobileTitle={props.mobileTitle}
          classNames={classNames}
          styles={styles}
          popupRender={popupRender}
          open={open}
          onClose={() => handleOpenChange(false)}
          options={options}
          value={value}
          onChange={handleValueChange}
          onMultiChange={handleMultiChange}
          placeholder={placeholder}
          showSearch={showSearch}
          searchValue={search}
          onSearch={handleSearchChange}
          filterOption={filterOption}
          notFoundContent={notFoundContent}
          optionRender={optionRender}
          optionLabelWrap={optionLabelWrap}
          multiple={isMultiple}
          hideSelected={hideSelected}
          maxCount={maxCount}
          mode={mode}
          tokenSeparators={tokenSeparators}
          onSearchClear={clearAfterSelection}
          disabled={resolvedDisabled}
        />
      </>
    );
  }

  // ---- Desktop: Radix Select ----
  const { side, align: physicalAlign } =
    PLACEMENT_MAP[
      placement ?? (direction === 'rtl' ? 'bottomRight' : 'bottomLeft')
    ];
  const align =
    direction === 'rtl'
      ? physicalAlign === 'start'
        ? 'end'
        : 'start'
      : physicalAlign;

  const contentStyle: CSSProperties = { ...styles?.popup };
  if (typeof popupMatchSelectWidth === 'number') {
    contentStyle.width = popupMatchSelectWidth;
  }
  if (optionLabelWrap) {
    contentStyle.maxWidth = 'var(--tao-select-available-width)';
    contentStyle.minWidth =
      'min(var(--radix-select-trigger-width), var(--tao-select-available-width))';
    if (popupMatchSelectWidth === false) {
      contentStyle.minWidth = 0;
      contentStyle.width = 'max-content';
    }
  }

  // In multi mode, Radix doesn't manage our value — we render our own checkmarks.
  const radixValue = isMultiple ? '' : ((value as string | undefined) ?? '');

  const resultCount = filteredFlatOptions.length;

  let optIndex = 0;
  const renderItem = (opt: SelectOption): ReactNode => {
    const index = optIndex++;
    const textLabel =
      typeof opt.label === 'string' ? opt.label : String(opt.label);
    const isSelected = selectedValueSet.has(opt.value);
    const itemDisabled =
      resolvedDisabled || opt.disabled || (!isSelected && overMaxCount);
    // Radix closes on activation but skips onValueChange for its current value.
    // Keep its own pointer/keyboard rules, including Space during typeahead.
    const markReselection = () => {
      repeatedOptionRef.current = opt.value;
      queueMicrotask(() => {
        repeatedOptionRef.current = undefined;
      });
    };
    const reselectable = !isMultiple && isSelected && !itemDisabled;

    return (
      <RadixSelect.Item
        key={opt.value}
        value={opt.value}
        disabled={itemDisabled}
        onPointerUp={reselectable ? markReselection : undefined}
        onClick={reselectable ? markReselection : undefined}
        onKeyDown={
          reselectable
            ? (event) => {
                if (event.key === 'Enter' || event.key === ' ')
                  markReselection();
              }
            : undefined
        }
        data-tao-select-item=""
        data-tao-label-wrap={optionLabelWrap || undefined}
        data-tao-has-desc={opt.description != null || undefined}
        data-tao-selected={isMultiple && isSelected ? '' : undefined}
        className={cx(classNames?.item)}
        style={styles?.item}
      >
        {optionRender ? (
          <>
            {optionRender(opt, { index })}
            <RadixSelect.ItemText style={{ display: 'none' }}>
              {textLabel}
            </RadixSelect.ItemText>
          </>
        ) : (
          <>
            {opt.icon != null && (
              <span
                data-tao-select-item-icon=""
                className={cx(classNames?.itemIcon)}
                style={styles?.itemIcon}
              >
                {opt.icon}
              </span>
            )}
            <span
              data-tao-select-item-main=""
              className={cx(classNames?.itemLabel)}
              style={styles?.itemLabel}
            >
              <RadixSelect.ItemText data-tao-select-item-label="">
                {opt.label}
              </RadixSelect.ItemText>
              {opt.description != null && (
                <span
                  data-tao-select-item-desc=""
                  className={cx(classNames?.itemDesc)}
                  style={styles?.itemDesc}
                >
                  {opt.description}
                </span>
              )}
            </span>
          </>
        )}
        {isMultiple || optionLabelWrap ? (
          (isSelected || optionLabelWrap) && (
            <span data-tao-select-check="">
              <CheckIcon />
            </span>
          )
        ) : (
          <RadixSelect.ItemIndicator data-tao-select-check="">
            <CheckIcon />
          </RadixSelect.ItemIndicator>
        )}
      </RadixSelect.Item>
    );
  };

  const renderTree = (opts: SelectOption[]): ReactNode =>
    opts.map((o) =>
      o.options ? (
        <RadixSelect.Group
          key={o.value}
          data-tao-select-group=""
          className={cx(classNames?.group)}
          style={styles?.group}
        >
          <RadixSelect.Label
            data-tao-select-group-label=""
            className={cx(classNames?.groupLabel)}
            style={styles?.groupLabel}
          >
            {o.label}
          </RadixSelect.Label>
          {renderTree(o.options)}
        </RadixSelect.Group>
      ) : (
        renderItem(o)
      ),
    );

  const lastSearchIndex = Math.max(searchableOptions.length - 1, 0);
  const previousSearchIndex =
    searchableOptions[activeSearch.index]?.value === activeSearch.value
      ? activeSearch.index
      : searchableOptions.findIndex(
          (option) => option.value === activeSearch.value,
        );
  const boundedSearchIndex =
    previousSearchIndex < 0
      ? Math.min(activeSearch.index, lastSearchIndex)
      : previousSearchIndex;
  const activeSearchOption = searchableOptions[boundedSearchIndex];
  if (
    hasInlineSearch &&
    (activeSearch.index !== boundedSearchIndex ||
      activeSearch.value !== activeSearchOption?.value)
  ) {
    setActiveSearchIndex(boundedSearchIndex);
  }
  const searchableMenuNode = (
    <SearchableSelectList
      id={searchListboxId}
      options={filteredOptions}
      resultCount={resultCount}
      searchableOptions={searchableOptions}
      activeValue={activeSearchOption?.value}
      selectedValues={valueArray}
      multiple={isMultiple}
      disabled={resolvedDisabled}
      maxCountReached={overMaxCount}
      listHeight={listHeight}
      notFoundContent={notFoundContent}
      optionRender={optionRender}
      optionLabelWrap={optionLabelWrap}
      classNames={classNames}
      styles={styles}
      onActiveIndexChange={setActiveSearchIndex}
      onValueChange={handleValueChange}
      onClose={closeSearch}
    />
  );

  const container =
    getPopupContainer && triggerRef.current
      ? getPopupContainer(triggerRef.current)
      : undefined;

  const selectedLabel = selectedOption?.label;
  const selectedLabelId =
    selectedLabel != null && typeof selectedLabel === 'object'
      ? `${searchListboxId}-selected-label`
      : undefined;
  const inlineSearchInput = (
    <input
      ref={inputRef}
      id={id}
      role="combobox"
      {...ariaProps}
      data-tao-select-trigger-input=""
      className={cx(classNames?.searchInput)}
      style={styles?.searchInput}
      value={search}
      placeholder={
        isMultiple && selectedOptions.length === 0 ? placeholder : undefined
      }
      disabled={resolvedDisabled}
      aria-expanded={open}
      aria-autocomplete="list"
      aria-controls={open ? searchListboxId : undefined}
      aria-activedescendant={
        open && activeSearchOption
          ? searchOptionId(searchListboxId, activeSearchOption.value)
          : undefined
      }
      aria-label={
        props['aria-label'] ??
        (typeof selectedLabel === 'string' || typeof selectedLabel === 'number'
          ? String(selectedLabel)
          : selectedLabelId
            ? undefined
            : placeholder)
      }
      aria-labelledby={
        props['aria-labelledby'] ??
        (props['aria-label'] == null ? selectedLabelId : undefined)
      }
      // biome-ignore lint/a11y/noAutofocus: Select exposes autoFocus to match native input-like controls.
      autoFocus={autoFocus}
      autoComplete="off"
      onCompositionStart={() => {
        composingRef.current = true;
      }}
      onCompositionEnd={() => {
        composingRef.current = false;
      }}
      onBlur={(event) => {
        composingRef.current = false;
        if (
          !open &&
          requestedOpen &&
          !isOpenControlled &&
          !triggerRef.current?.contains(event.relatedTarget as Node | null)
        ) {
          setOpenInternal(false);
        }
      }}
      onClick={(event) => {
        if (open) event.stopPropagation();
      }}
      onChange={(event) => {
        handleSearchChange(event.target.value);
        // In tags mode Enter creates the typed text until a suggestion is chosen.
        setActiveSearch({ index: mode === 'tags' ? -1 : 0 });
        if (!open) handleOpenChange(true);
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (isComposingKey(event.nativeEvent)) return;
        handleSearchKeyDown(event);
        if (event.defaultPrevented) return;
        if (event.key === 'Escape') {
          handleSearchChange('');
          handleOpenChange(false);
          return;
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          const down = event.key === 'ArrowDown';
          const startAtEdge =
            !requestedOpen && (isMultiple || value === undefined);
          const nextIndex = boundedSearchIndex + (down ? 1 : -1);
          if (startAtEdge) setActiveSearchIndex(down ? 0 : lastSearchIndex);
          else
            setActiveSearchIndex(
              Math.min(lastSearchIndex, Math.max(0, nextIndex)),
            );
          if (!requestedOpen) handleOpenChange(true);
          return;
        }
        if (event.key !== 'Enter') return;
        event.preventDefault();
        if (!requestedOpen) {
          handleOpenChange(true);
        } else if (activeSearchOption) {
          handleValueChange(activeSearchOption.value);
          if (!isMultiple) handleOpenChange(false);
        } else if (mode === 'tags' && addTokens(search)) {
          clearAfterSelection();
        }
      }}
    />
  );

  if (hasInlineSearch) {
    const searchableContentStyle: CSSProperties = { ...contentStyle };
    if (popupMatchSelectWidth === true) {
      searchableContentStyle.minWidth = optionLabelWrap
        ? 'min(var(--radix-popover-trigger-width), var(--tao-select-available-width))'
        : 'var(--radix-popover-trigger-width)';
    } else if (popupMatchSelectWidth === false && !optionLabelWrap) {
      searchableContentStyle.minWidth = 'max-content';
    }

    return (
      <Popover.Root open={open} onOpenChange={handleOpenChange}>
        <Popover.Trigger asChild>
          {/* biome-ignore lint/a11y/noStaticElementInteractions: pointer interactions on the trigger shell keep focus on the inline combobox input. */}
          <div
            ref={mergedTriggerRef}
            onBlur={triggerBlur}
            role="presentation"
            data-tao-control=""
            dir={direction}
            data-tao-select=""
            data-tao-inline-search=""
            data-tao-multiple={isMultiple || undefined}
            data-tao-size={resolvedSize}
            data-tao-variant={resolvedVariant}
            data-disabled={resolvedDisabled || undefined}
            data-tao-disabled={resolvedDisabled || undefined}
            {...statusProps}
            className={cx(classNames?.root, className)}
            style={{ ...styles?.root, ...style }}
            onMouseDown={(event) => {
              if (resolvedDisabled) return;
              const target = event.target as HTMLElement;
              if (
                target !== inputRef.current &&
                !target.closest(
                  '[data-tao-select-clear], [data-tao-select-tag-close]',
                )
              ) {
                event.preventDefault();
                inputRef.current?.focus();
              }
            }}
            onClick={(event) => {
              const target = event.target as HTMLElement;
              if (
                target.closest(
                  '[data-tao-select-clear], [data-tao-select-tag-close]',
                )
              ) {
                return;
              }
              if (open && !target.closest('[data-tao-select-icons]')) {
                event.preventDefault();
              }
            }}
          >
            {prefix != null && (
              <span
                data-tao-select-prefix=""
                className={cx(classNames?.prefix)}
                style={styles?.prefix}
              >
                {prefix}
              </span>
            )}
            {isMultiple ? (
              <span
                data-tao-select-values=""
                className={cx(classNames?.values)}
                style={styles?.values}
              >
                {tags}
                {inlineSearchInput}
              </span>
            ) : (
              <>
                {selectedOption?.icon != null && (
                  <span data-tao-select-value-icon="">
                    {selectedOption.icon}
                  </span>
                )}
                <span
                  data-tao-select-search-trigger=""
                  className={cx(classNames?.search)}
                  style={styles?.search}
                >
                  {inlineSearchInput}
                  {(!search || selectedLabelId) && (
                    <span
                      id={selectedLabelId}
                      hidden={!!search}
                      data-tao-select-trigger-value=""
                      data-tao-select-placeholder={
                        selectedOption ? undefined : ''
                      }
                      className={cx(
                        selectedOption ? undefined : classNames?.placeholder,
                      )}
                      style={selectedOption ? undefined : styles?.placeholder}
                    >
                      {selectedOption && labelRender
                        ? labelRender(selectedOption)
                        : selectedOption
                          ? selectedOption.label
                          : placeholder}
                    </span>
                  )}
                </span>
              </>
            )}
            {searchableTrailingIcons}
          </div>
        </Popover.Trigger>

        {hiddenInputs}

        <Popover.Portal container={container}>
          <TaoPortalScope asChild direction={direction}>
            <Popover.Content
              data-tao-select-content=""
              ref={popupRef}
              onBlur={popupBlur}
              data-tao-size={resolvedSize}
              data-tao-popup-width={
                popupMatchSelectWidth === false ? 'content' : undefined
              }
              className={cx(classNames?.popup)}
              style={searchableContentStyle}
              side={side}
              align={align}
              sideOffset={4}
              onInteractOutside={(event) => {
                if (
                  !triggerRef.current?.contains(event.target as Node | null)
                ) {
                  interactedOutsideRef.current = true;
                }
              }}
              onEscapeKeyDown={handleEscapeKeyDown}
              onOpenAutoFocus={(event) => event.preventDefault()}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                const interactedOutside = interactedOutsideRef.current;
                interactedOutsideRef.current = false;
                const input = inputRef.current;
                if (
                  !interactedOutside &&
                  input &&
                  input.ownerDocument.activeElement === input.ownerDocument.body
                )
                  input.focus();
              }}
            >
              <PopupMenu
                render={() =>
                  popupRender
                    ? popupRender(searchableMenuNode)
                    : searchableMenuNode
                }
              />
            </Popover.Content>
          </TaoPortalScope>
        </Popover.Portal>
      </Popover.Root>
    );
  }

  const menuNode: ReactNode = (
    <RadixSelect.Viewport
      data-tao-select-viewport=""
      style={{ maxHeight: listHeight }}
    >
      {resultCount > 0 ? (
        renderTree(filteredOptions)
      ) : (
        <div
          data-tao-select-empty=""
          className={cx(classNames?.empty)}
          style={styles?.empty}
        >
          {notFoundContent}
        </div>
      )}
    </RadixSelect.Viewport>
  );

  return (
    <RadixSelect.Root
      dir={direction}
      value={radixValue}
      onValueChange={handleValueChange}
      disabled={resolvedDisabled}
      open={open}
      onOpenChange={handleOpenChange}
    >
      <RadixSelect.Trigger asChild onBlur={triggerBlur}>
        <div
          ref={mergedTriggerRef}
          tabIndex={resolvedDisabled ? -1 : 0}
          id={id}
          {...ariaProps}
          data-tao-control=""
          dir={direction}
          data-tao-select=""
          data-tao-size={resolvedSize}
          data-tao-variant={resolvedVariant}
          data-tao-disabled={resolvedDisabled || undefined}
          data-tao-multiple={isMultiple || undefined}
          {...statusProps}
          className={cx(classNames?.root, className)}
          style={{ ...styles?.root, ...style }}
        >
          {prefix != null && (
            <span
              data-tao-select-prefix=""
              className={cx(classNames?.prefix)}
              style={styles?.prefix}
            >
              {prefix}
            </span>
          )}
          {isMultiple ? (
            <span
              data-tao-select-values=""
              className={cx(classNames?.values)}
              style={styles?.values}
            >
              {selectedOptions.length > 0 ? (
                tags
              ) : (
                <span
                  data-tao-select-placeholder=""
                  className={cx(classNames?.placeholder)}
                  style={styles?.placeholder}
                >
                  {placeholder}
                </span>
              )}
            </span>
          ) : (
            <>
              {selectedOption?.icon != null && (
                <span data-tao-select-value-icon="">{selectedOption.icon}</span>
              )}
              {selectedOption && labelRender ? (
                <span data-tao-select-value="">
                  {labelRender(selectedOption)}
                </span>
              ) : selectedOption ? (
                <span data-tao-select-value="">{selectedOption.label}</span>
              ) : (
                <span
                  data-tao-select-placeholder=""
                  className={cx(classNames?.placeholder)}
                  style={styles?.placeholder}
                >
                  {placeholder}
                </span>
              )}
            </>
          )}
          {trailingIcons}
        </div>
      </RadixSelect.Trigger>
      {hiddenInputs}

      <RadixSelect.Portal container={container}>
        <TaoPortalScope asChild direction={direction}>
          <RadixSelect.Content
            data-tao-select-content=""
            ref={popupRef}
            onBlur={popupBlur}
            data-tao-size={resolvedSize}
            data-tao-popup-width={
              popupMatchSelectWidth === false ? 'content' : undefined
            }
            className={cx(classNames?.popup)}
            style={contentStyle}
            position="popper"
            onEscapeKeyDown={handleEscapeKeyDown}
            side={side}
            align={align}
            sideOffset={4}
          >
            {showSearch && !hasInlineSearch && (
              <div
                data-tao-select-search=""
                className={cx(classNames?.search)}
                style={styles?.search}
              >
                <span data-tao-select-search-icon="">
                  <SearchIcon />
                </span>
                <input
                  ref={inputRef}
                  data-tao-select-search-input=""
                  className={cx(classNames?.searchInput)}
                  style={styles?.searchInput}
                  value={search}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  onKeyDown={(e) => {
                    // Stop propagation so Radix Content's typeahead / arrow-key
                    // navigation doesn't swallow keystrokes meant for this input.
                    e.stopPropagation();
                    handleSearchKeyDown(e);
                  }}
                  placeholder={ctx.locale.searchPlaceholder}
                  autoComplete="off"
                />
              </div>
            )}
            {popupRender ? popupRender(menuNode) : menuNode}
          </RadixSelect.Content>
        </TaoPortalScope>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  );
});
