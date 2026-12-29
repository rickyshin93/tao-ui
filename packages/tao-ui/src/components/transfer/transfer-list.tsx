import {
  type CSSProperties,
  type ChangeEvent,
  memo,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useMemo,
  useState,
} from 'react';
import { useTaoConfig } from '../../provider/tao-provider';
import { formatLocaleNumber } from '../../utils/intl-format';
import { useCommittedRef } from '../../utils/refs';
import { typedKey } from '../../utils/typed-key';
import { Checkbox } from '../checkbox/checkbox';
import { DropdownCore as Dropdown } from '../dropdown/dropdown-core';
import { Empty } from '../empty/empty';
import { ListPaginationControl } from '../list/list-pagination';
import { getPageBounds } from '../pagination/page-bounds';
import { ChevronDownIcon } from '../select/select-icons';
import { TransferSearch } from './transfer-parts';
import type {
  RenderedItem,
  TransferItem,
  TransferKey,
  TransferListProps,
  TransferSemanticPart,
} from './transfer-types';

interface TransferRowProps {
  itemKey: TransferKey;
  renderedEl: ReactNode;
  renderedText: string;
  labelText?: string;
  isChecked: boolean;
  rowDisabled: boolean;
  showRemove?: boolean;
  removeText: string;
  itemClassName?: string;
  itemStyle?: CSSProperties;
  itemContentClassName?: string;
  itemContentStyle?: CSSProperties;
  itemIconClassName?: string;
  itemIconStyle?: CSSProperties;
  checkboxClassNames?: { indicator?: string; label?: string };
  checkboxStyles?: { indicator?: CSSProperties; label?: CSSProperties };
  onToggle: (
    key: TransferKey,
    checked: boolean,
    event: ChangeEvent<HTMLInputElement>,
  ) => void;
  onRemove?: (key: TransferKey) => void;
}

const TransferListRow = memo(function TransferListRow({
  itemKey,
  renderedEl,
  renderedText,
  labelText,
  isChecked,
  rowDisabled,
  showRemove,
  removeText,
  itemClassName,
  itemStyle,
  itemContentClassName,
  itemContentStyle,
  itemIconClassName,
  itemIconStyle,
  checkboxClassNames,
  checkboxStyles,
  onToggle,
  onRemove,
}: TransferRowProps) {
  return (
    <li
      data-tao-transfer-item=""
      data-tao-disabled={rowDisabled ? '' : undefined}
      data-tao-checked={isChecked ? '' : undefined}
      className={itemClassName}
      style={itemStyle}
    >
      {showRemove ? (
        <>
          <span
            data-tao-transfer-content=""
            className={itemContentClassName}
            style={itemContentStyle}
          >
            {renderedEl}
          </span>
          <button
            data-tao-transfer-remove=""
            type="button"
            disabled={rowDisabled}
            aria-label={`${removeText} ${renderedText}`}
            onClick={() => onRemove?.(itemKey)}
            className={itemIconClassName}
            style={itemIconStyle}
          >
            ×
          </button>
        </>
      ) : (
        <Checkbox
          aria-label={labelText}
          checked={isChecked}
          disabled={rowDisabled}
          onChange={(event) => onToggle(itemKey, event.target.checked, event)}
          classNames={checkboxClassNames}
          styles={checkboxStyles}
        >
          {renderedEl}
        </Checkbox>
      )}
    </li>
  );
});

export function enabledKeys(items: TransferItem[]) {
  const keys: TransferKey[] = [];
  for (const item of items) {
    if (item.key != null && !item.disabled) keys.push(item.key);
  }
  return keys;
}

export function TransferList<T extends TransferItem>(
  props: TransferListProps<T>,
) {
  const { locale } = useTaoConfig();
  const {
    prefixCls,
    style,
    classNames,
    styles,
    titleText,
    dataSource,
    filterOption,
    checkedKeys,
    handleFilter,
    handleClear,
    onItemSelect,
    onItemSelectAll,
    onItemRemove,
    render,
    showSearch,
    renderList,
    footer,
    onScroll,
    disabled,
    direction,
    showSelectAll = true,
    selectAllLabel,
    showRemove,
    pagination,
    selectionsIcon,
    notFoundContent,
    searchPlaceholder,
    itemUnit,
    itemsUnit,
    itemCount,
    remove = locale.remove('').trim(),
    selectAll = locale.messages.selectAll,
    deselectAll = locale.messages.deselectAll,
    selectCurrent = locale.messages.selectCurrent,
    selectInvert = locale.messages.invertCurrent,
    removeAll = locale.messages.removeAll,
    removeCurrent = locale.messages.removeCurrent,
  } = props;
  const searchOptions = typeof showSearch === 'object' ? showSearch : {};
  const [search, setSearch] = useState(searchOptions.defaultValue ?? '');
  const [page, setPage] = useState(1);
  const paging = typeof pagination === 'object' ? pagination : {};
  const configuredSize = paging.pageSize ?? 10;
  const [pageSizing, setPageSizing] = useState({
    configuredSize,
    pageSize: configuredSize,
  });
  const sizeChanged = pageSizing.configuredSize !== configuredSize;
  const pageSize = sizeChanged ? configuredSize : pageSizing.pageSize;
  if (sizeChanged) setPageSizing({ configuredSize, pageSize });
  const renderItem = useCallback(
    (item: T): RenderedItem<T> & { labelText?: string } => {
      const rendered = render ? render(item) : (item.title ?? String(item.key));
      if (rendered && typeof rendered === 'object' && 'value' in rendered)
        return {
          item,
          renderedEl: rendered.label,
          renderedText: rendered.value,
        };
      const renderedText =
        typeof rendered === 'string'
          ? rendered
          : (item.title ?? String(item.key));
      return {
        item,
        renderedEl: rendered,
        renderedText,
        labelText: renderedText,
      };
    },
    [render],
  );
  const query = showSearch ? search : '';
  // Only default text search can depend on a renderer's off-page values.
  const searchRendered = !!query && !filterOption && !!render;
  const searchable = useMemo(
    () => (searchRendered ? dataSource.map(renderItem) : undefined),
    [dataSource, renderItem, searchRendered],
  );
  const { filteredItems, matches } = useMemo(() => {
    if (!query) return { filteredItems: dataSource };
    if (searchable) {
      const matches = searchable.filter(({ renderedText }) =>
        renderedText.includes(query),
      );
      return { filteredItems: matches.map(({ item }) => item), matches };
    }
    const filteredItems = dataSource.filter((item) =>
      filterOption
        ? filterOption(query, item, direction)
        : (item.title ?? String(item.key)).includes(query),
    );
    return { filteredItems };
  }, [query, searchable, dataSource, filterOption, direction]);
  const { boundedCurrent: current } = getPageBounds(
    filteredItems.length,
    pageSize,
    page,
  );
  if (pagination && page !== current) setPage(current);
  const start = (current - 1) * pageSize;
  const end = start + pageSize;
  const paged = !!pagination;
  const pageItems = useMemo(
    () => (paged ? filteredItems.slice(start, end) : filteredItems),
    [paged, filteredItems, start, end],
  );
  const renderPage = paged && !renderList;
  const rows = useMemo(() => {
    if (matches) return renderPage ? matches.slice(start, end) : matches;
    return (renderPage ? pageItems : filteredItems).map(renderItem);
  }, [renderPage, pageItems, filteredItems, matches, start, end, renderItem]);
  const enabled = useMemo(() => enabledKeys(filteredItems), [filteredItems]);
  const enabledPage = useMemo(
    () => (paged ? enabledKeys(pageItems) : enabled),
    [paged, pageItems, enabled],
  );
  const checkedKeySet = useMemo(() => new Set(checkedKeys), [checkedKeys]);
  const selectedCount = useMemo(() => {
    if (!checkedKeySet.size) return 0;
    let count = 0;
    for (const key of enabled) {
      if (!checkedKeySet.has(key)) continue;
      count++;
      if (count === checkedKeySet.size) break;
    }
    return count;
  }, [enabled, checkedKeySet]);
  const allSelected = enabled.length > 0 && selectedCount === enabled.length;
  const selectLabel =
    typeof selectAllLabel === 'function'
      ? selectAllLabel({ selectedCount, totalCount: filteredItems.length })
      : (selectAllLabel ??
        `${selectedCount ? `${formatLocaleNumber(selectedCount, locale.numberLocale)}/` : ''}${itemCount ? itemCount(filteredItems.length) : `${filteredItems.length} ${filteredItems.length === 1 ? itemUnit : itemsUnit}`}`);
  const clear = () => {
    setSearch('');
    setPage(1);
    handleClear();
  };
  const customBody = renderList?.({
    ...props,
    filteredItems,
    filteredRenderItems: rows,
    selectedKeys: checkedKeys,
  });
  const sectionName =
    typeof titleText === 'string' && titleText
      ? titleText
      : direction === 'left'
        ? locale.messages.source
        : locale.messages.target;
  const itemActionRef = useCommittedRef({
    onItemSelect,
    onItemRemove,
    filteredItems,
  });
  const handleToggleRow = useCallback(
    (
      key: TransferKey,
      checked: boolean,
      event: ChangeEvent<HTMLInputElement>,
    ) => {
      itemActionRef.current.onItemSelect(
        key,
        checked,
        {
          shiftKey: (event.nativeEvent as globalThis.MouseEvent).shiftKey,
        } as MouseEvent<Element>,
        itemActionRef.current.filteredItems,
      );
    },
    [itemActionRef],
  );
  const handleRemoveRow = useCallback(
    (key: TransferKey) => {
      itemActionRef.current.onItemRemove?.([key]);
    },
    [itemActionRef],
  );
  const checkboxClassNames = useMemo(
    () =>
      classNames?.itemIcon || classNames?.itemContent
        ? { indicator: classNames?.itemIcon, label: classNames?.itemContent }
        : undefined,
    [classNames?.itemIcon, classNames?.itemContent],
  );
  const checkboxStyles = useMemo(
    () =>
      styles?.itemIcon || styles?.itemContent
        ? { indicator: styles?.itemIcon, label: styles?.itemContent }
        : undefined,
    [styles?.itemIcon, styles?.itemContent],
  );
  const semantic = (
    part: Exclude<TransferSemanticPart, 'root' | 'actions'>,
  ) => ({ className: classNames?.[part], style: styles?.[part] });
  const menuItems = showRemove
    ? [
        ...(pagination
          ? [
              {
                key: 'removeCurrent',
                label: removeCurrent,
                disabled: !enabledPage.length,
                onClick: () => onItemRemove?.(enabledPage),
              },
            ]
          : []),
        {
          key: 'removeAll',
          label: removeAll,
          onClick: () => onItemRemove?.(enabled),
        },
      ]
    : [
        {
          key: 'selectAll',
          label: allSelected ? deselectAll : selectAll,
          onClick: () => onItemSelectAll(enabled, !allSelected),
        },
        ...(pagination
          ? [
              {
                key: 'selectCurrent',
                label: selectCurrent,
                disabled: !enabledPage.length,
                onClick: () => onItemSelectAll(enabledPage, true),
              },
            ]
          : []),
        {
          key: 'selectInvert',
          label: selectInvert,
          disabled: !enabledPage.length,
          onClick: () => {
            const selected = new Set(checkedKeys);
            for (const key of enabledPage) {
              if (selected.has(key)) selected.delete(key);
              else selected.add(key);
            }
            onItemSelectAll([...selected], 'replace');
          },
        },
      ];
  return (
    <section
      data-tao-transfer-section=""
      data-tao-direction={direction}
      aria-label={sectionName}
      className={[prefixCls, classNames?.section].filter(Boolean).join(' ')}
      style={{ ...style, ...styles?.section }}
    >
      <div data-tao-transfer-header="" {...semantic('header')}>
        {showSelectAll && (
          <>
            {!showRemove && !pagination && (
              <Checkbox
                aria-label={`${selectAll} ${sectionName}`}
                checked={allSelected}
                indeterminate={selectedCount > 0 && !allSelected}
                disabled={disabled || !enabled.length}
                onChange={() => onItemSelectAll(enabled, !allSelected)}
              />
            )}
            <Dropdown
              menu={{ items: menuItems }}
              disabled={disabled || !enabled.length}
            >
              <button
                data-tao-transfer-selection=""
                type="button"
                aria-label={`${locale.messages.selectionActions} ${sectionName}`}
                disabled={disabled || !enabled.length}
              >
                {selectionsIcon ?? <ChevronDownIcon />}
              </button>
            </Dropdown>
          </>
        )}
        <span data-tao-transfer-count="">{selectLabel}</span>
        <span data-tao-transfer-title="" {...semantic('title')}>
          {titleText}
        </span>
      </div>
      <div data-tao-transfer-body="" {...semantic('body')}>
        {showSearch && (
          <div data-tao-transfer-search="">
            <TransferSearch
              placeholder={searchOptions.placeholder ?? searchPlaceholder}
              aria-label={`${sectionName} ${searchOptions.placeholder ?? searchPlaceholder}`}
              value={search}
              disabled={disabled}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
                handleFilter(event);
              }}
              handleClear={clear}
            />
          </div>
        )}
        {renderList ? (
          customBody
        ) : (
          <ul
            data-tao-transfer-list=""
            {...semantic('list')}
            onScroll={onScroll}
          >
            {rows.length ? (
              rows.map(({ item, renderedEl, renderedText, labelText }) => (
                <TransferListRow
                  key={typedKey(item.key!)}
                  itemKey={item.key!}
                  renderedEl={renderedEl}
                  renderedText={renderedText}
                  labelText={labelText}
                  isChecked={checkedKeySet.has(item.key!)}
                  rowDisabled={!!(disabled || item.disabled)}
                  showRemove={showRemove}
                  removeText={remove}
                  itemClassName={classNames?.item}
                  itemStyle={styles?.item}
                  itemContentClassName={classNames?.itemContent}
                  itemContentStyle={styles?.itemContent}
                  itemIconClassName={classNames?.itemIcon}
                  itemIconStyle={styles?.itemIcon}
                  checkboxClassNames={checkboxClassNames}
                  checkboxStyles={checkboxStyles}
                  onToggle={handleToggleRow}
                  onRemove={handleRemoveRow}
                />
              ))
            ) : (
              <li data-tao-transfer-empty="">
                {(Array.isArray(notFoundContent)
                  ? notFoundContent[direction === 'left' ? 0 : 1]
                  : notFoundContent) ?? (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />
                )}
              </li>
            )}
          </ul>
        )}
        {pagination && !renderList && (
          <div data-tao-transfer-pagination="">
            <ListPaginationControl
              size="small"
              {...paging}
              simple={paging.simple ?? true}
              current={current}
              pageSize={pageSize}
              total={filteredItems.length}
              showSizeChanger={paging.showSizeChanger ?? false}
              disabled={disabled}
              onChange={(next, nextSize) => {
                setPage(next);
                setPageSizing({ configuredSize, pageSize: nextSize });
              }}
            />
          </div>
        )}
      </div>
      {footer && (
        <div data-tao-transfer-footer="" {...semantic('footer')}>
          {footer(props, { direction })}
        </div>
      )}
    </section>
  );
}
