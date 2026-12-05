import {
  type ComponentType,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  useState,
} from 'react';
import { type TaoSize, useTaoConfig } from '../../provider/tao-context';
import {
  cx,
  type SemanticClassNames,
  type SemanticStyles,
} from '../../utils/semantic';
import { Select, type SelectProps } from '../select/select';
import './list-pagination.css';

export interface ListPaginationLocale {
  items_per_page?: string;
  jump_to?: string;
  jump_to_confirm?: string;
  page?: string;
  prev_page?: string;
  next_page?: string;
  prev_5?: string;
  next_5?: string;
  prev_3?: string;
  next_3?: string;
  page_size?: string;
}

export interface ListPaginationSizeChangerInfo {
  disabled: boolean;
  size: number;
  quickGo: (value: number) => void;
  onSizeChange: (value: number) => void;
  selectComponentClass?: ComponentType<unknown>;
  selectPrefixCls?: string;
  changeSize?: (value: number) => void;
  current: number;
  pageSize: number;
  options: { value: number; label: string }[];
  className: string;
  'aria-label': string;
}

export interface ListPagination {
  position?: 'top' | 'bottom' | 'both';
  size?: TaoSize | 'default';
  responsive?: boolean;
  prefixCls?: string;
  rootClassName?: string;
  className?: string;
  style?: CSSProperties;
  current?: number;
  defaultCurrent?: number;
  pageSize?: number;
  defaultPageSize?: number;
  total?: number;
  disabled?: boolean;
  hideOnSinglePage?: boolean;
  simple?: boolean | { readOnly?: boolean };
  showLessItems?: boolean;
  showTitle?: boolean;
  showTotal?: (total: number, range: [number, number]) => ReactNode;
  onChange?: (page: number, pageSize: number, info?: unknown) => void;
  onShowSizeChange?: (current: number, size: number) => void;
  components?: {
    sizeChanger?: ComponentType<{
      value: number;
      onChange: (value: number) => void;
      disabled: boolean;
      className: string;
    }>;
  };
  selectComponentClass?: ComponentType<{
    value: number;
    onChange: (value: number) => void;
    disabled: boolean;
    className: string;
  }>;
  showSizeChanger?: boolean | SelectProps;
  pageSizeOptions?: (string | number)[];
  showQuickJumper?: boolean | { goButton?: ReactNode };
  itemRender?: (
    page: number,
    type: 'page' | 'prev' | 'next' | 'jump-prev' | 'jump-next',
    element: ReactNode,
  ) => ReactNode;
  sizeChangerRender?: (info: ListPaginationSizeChangerInfo) => ReactNode;
  locale?: ListPaginationLocale;
  align?: 'start' | 'center' | 'end';
  classNames?:
    | SemanticClassNames<'root' | 'item'>
    | ((info: {
        props: ListPagination;
      }) => SemanticClassNames<'root' | 'item'>);
  styles?:
    | SemanticStyles<'root' | 'item'>
    | ((info: { props: ListPagination }) => SemanticStyles<'root' | 'item'>);
}

function buildPageList(
  current: number,
  totalPages: number,
  showLessItems: boolean,
): (number | 'jump-prev' | 'jump-next')[] {
  const buffer = showLessItems ? 1 : 2;
  if (totalPages <= 3 + buffer * 2) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: (number | 'jump-prev' | 'jump-next')[] = [1];
  let left = Math.max(2, current - buffer);
  let right = Math.min(totalPages - 1, current + buffer);
  if (current - 1 <= buffer) right = Math.min(totalPages - 1, 1 + buffer * 2);
  if (totalPages - current <= buffer) {
    left = Math.max(2, totalPages - buffer * 2);
  }
  if (left > 2) pages.push('jump-prev');
  for (let p = left; p <= right; p += 1) pages.push(p);
  if (right < totalPages - 1) pages.push('jump-next');
  pages.push(totalPages);
  return pages;
}

export function ListPaginationControl(props: ListPagination) {
  const {
    position: _position,
    size,
    responsive,
    prefixCls = 'tao-list-pages',
    rootClassName,
    className,
    classNames,
    styles,
    style,
    components,
    selectComponentClass,
    showSizeChanger,
    pageSizeOptions = [10, 20, 50, 100],
    showQuickJumper,
    showLessItems = false,
    showTotal,
    hideOnSinglePage = false,
    simple = false,
    itemRender,
    locale,
    sizeChangerRender,
    total = 0,
    onChange,
    onShowSizeChange,
  } = props;

  const {
    locale: contextLocale,
    size: contextSize,
    disabled: ctxDisabled,
  } = useTaoConfig();
  const isDisabled = !!(props.disabled ?? ctxDisabled);

  const [innerPageSize, setInnerPageSize] = useState(
    props.defaultPageSize ?? 10,
  );
  const resolvedPageSize = Math.max(
    1,
    props.pageSize !== undefined ? props.pageSize : innerPageSize,
  );
  const totalPages = Math.max(1, Math.ceil(total / resolvedPageSize));

  const [innerCurrent, setInnerCurrent] = useState(props.defaultCurrent ?? 1);
  const rawCurrent = props.current !== undefined ? props.current : innerCurrent;
  const current = Math.min(totalPages, Math.max(1, rawCurrent));

  const [jumpText, setJumpText] = useState('');
  const [simpleInput, setSimpleInput] = useState<string | null>(null);

  if (hideOnSinglePage && totalPages <= 1) return null;

  const classes =
    typeof classNames === 'function' ? classNames({ props }) : classNames;
  const semanticStyles =
    typeof styles === 'function' ? styles({ props }) : styles;
  const CustomSelect = components?.sizeChanger ?? selectComponentClass;
  const selectProps: Partial<SelectProps> =
    typeof showSizeChanger === 'object' ? showSizeChanger : {};

  const mergedLocale = {
    items_per_page: contextLocale.messages.itemsPerPage,
    jump_to: contextLocale.messages.jumpTo,
    jump_to_confirm: contextLocale.messages.jumpToConfirm,
    page: contextLocale.messages.pageUnit,
    prev_page: contextLocale.messages.previousPage,
    next_page: contextLocale.messages.nextPage,
    page_size: contextLocale.messages.pageSize,
    prev_5: contextLocale.messages.previousPages,
    next_5: contextLocale.messages.nextPages,
    ...locale,
  };

  const goToPage = (nextPage: number, nextSize = resolvedPageSize) => {
    if (isDisabled) return;
    const maxPages = Math.max(1, Math.ceil(total / nextSize));
    const bounded = Math.min(maxPages, Math.max(1, nextPage));
    if (props.current === undefined) setInnerCurrent(bounded);
    setSimpleInput(null);
    onChange?.(bounded, nextSize);
  };

  const handleSizeChange = (nextSize: number) => {
    if (isDisabled || !Number.isFinite(nextSize) || nextSize < 1) return;
    const maxPages = Math.max(1, Math.ceil(total / nextSize));
    const bounded = Math.min(maxPages, Math.max(1, current));
    if (props.pageSize === undefined) setInnerPageSize(nextSize);
    if (props.current === undefined) setInnerCurrent(bounded);
    onShowSizeChange?.(bounded, nextSize);
    onChange?.(bounded, nextSize);
  };

  const renderNavButton = (
    page: number,
    type: 'page' | 'prev' | 'next' | 'jump-prev' | 'jump-next',
    disabledButton: boolean,
  ) => {
    const defaultEl = (
      <button
        data-tao-list-page-button=""
        type="button"
        aria-label={
          type === 'page'
            ? contextLocale.messages.page(page)
            : type === 'prev'
              ? contextLocale.previous
              : type === 'next'
                ? contextLocale.next
                : type === 'jump-prev'
                  ? contextLocale.messages.previousPages
                  : contextLocale.messages.nextPages
        }
        aria-current={type === 'page' && page === current ? 'page' : undefined}
        disabled={disabledButton}
        onClick={() => {
          if (!disabledButton) goToPage(page);
        }}
      >
        {type === 'page'
          ? page
          : type === 'prev'
            ? '‹'
            : type === 'next'
              ? '›'
              : '…'}
      </button>
    );
    return itemRender ? itemRender(page, type, defaultEl) : defaultEl;
  };

  const parsedSizeOptions = pageSizeOptions.map((opt) => {
    const num = Number(opt);
    return {
      value: num,
      label: `${num} ${mergedLocale.items_per_page}`,
    };
  });

  const shouldShowSizeChanger =
    showSizeChanger === undefined
      ? total > 50
      : typeof showSizeChanger === 'object'
        ? true
        : showSizeChanger;

  const commitQuickJump = () => {
    const parsed = Number.parseInt(jumpText.trim(), 10);
    setJumpText('');
    if (!Number.isNaN(parsed)) goToPage(parsed);
  };

  const handleQuickJumpKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') commitQuickJump();
  };

  const isSimpleReadOnly = typeof simple === 'object' && !!simple.readOnly;
  const rangeStart = total === 0 ? 0 : (current - 1) * resolvedPageSize + 1;
  const rangeEnd = Math.min(total, current * resolvedPageSize);
  const jumpStep = showLessItems ? 3 : 5;
  const prevDisabled = isDisabled || current <= 1;
  const nextDisabled = isDisabled || current >= totalPages;

  const renderSizeChanger = () => {
    if (!shouldShowSizeChanger) return null;
    const info: ListPaginationSizeChangerInfo = {
      disabled: isDisabled,
      size: resolvedPageSize,
      quickGo: goToPage,
      onSizeChange: handleSizeChange,
      changeSize: handleSizeChange,
      current,
      pageSize: resolvedPageSize,
      options: parsedSizeOptions,
      className: `${prefixCls}-options-size-changer`,
      'aria-label': mergedLocale.page_size,
    };
    if (sizeChangerRender) return sizeChangerRender(info);
    if (CustomSelect) {
      return (
        <CustomSelect
          value={info.size}
          onChange={info.onSizeChange}
          disabled={info.disabled}
          className={info.className}
        />
      );
    }
    return (
      <Select
        {...selectProps}
        value={String(info.size)}
        onChange={(value, option) => {
          info.onSizeChange(Number(value));
          selectProps.onChange?.(value, option);
        }}
        options={info.options.map((option) => ({
          ...option,
          value: String(option.value),
        }))}
        disabled={info.disabled}
        size={size === 'default' ? 'medium' : (size ?? contextSize)}
        aria-label={info['aria-label']}
        style={{ minWidth: 100, ...selectProps.style } as CSSProperties}
      />
    );
  };

  return (
    <div
      data-tao-list-pages=""
      data-tao-size={size === 'default' ? 'medium' : (size ?? contextSize)}
      data-tao-responsive={responsive ? '' : undefined}
    >
      <ul
        className={cx(
          prefixCls,
          simple && `${prefixCls}-simple`,
          isDisabled && `${prefixCls}-disabled`,
          classes?.root,
          rootClassName,
          className,
        )}
        style={{ ...semanticStyles?.root, ...style }}
      >
        {showTotal && (
          <li className={`${prefixCls}-total-text`}>
            {showTotal(total, [rangeStart, rangeEnd])}
          </li>
        )}

        <li
          className={cx(
            `${prefixCls}-prev`,
            prevDisabled && `${prefixCls}-disabled`,
          )}
          aria-disabled={prevDisabled}
        >
          {renderNavButton(Math.max(1, current - 1), 'prev', prevDisabled)}
        </li>

        {simple ? (
          <li className={`${prefixCls}-simple-pager`}>
            {isSimpleReadOnly ? (
              <span>{current}</span>
            ) : (
              <input
                type="text"
                aria-label={mergedLocale.page}
                disabled={isDisabled}
                value={simpleInput ?? String(current)}
                onChange={(event) => setSimpleInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    const parsed = Number.parseInt(
                      (simpleInput ?? '').trim(),
                      10,
                    );
                    if (!Number.isNaN(parsed)) goToPage(parsed);
                    else setSimpleInput(null);
                  }
                }}
                onBlur={() => setSimpleInput(null)}
              />
            )}
            <span className={`${prefixCls}-slash`}>/</span>
            <span>{totalPages}</span>
          </li>
        ) : (
          buildPageList(current, totalPages, showLessItems).map((entry) => {
            if (entry === 'jump-prev' || entry === 'jump-next') {
              const target =
                entry === 'jump-prev'
                  ? Math.max(1, current - jumpStep)
                  : Math.min(totalPages, current + jumpStep);
              return (
                <li
                  key={entry}
                  className={cx(`${prefixCls}-${entry}`, classes?.item)}
                  style={semanticStyles?.item}
                >
                  {renderNavButton(target, entry, isDisabled)}
                </li>
              );
            }
            const active = entry === current;
            return (
              <li
                key={entry}
                className={cx(
                  `${prefixCls}-item`,
                  `${prefixCls}-item-${entry}`,
                  active && `${prefixCls}-item-active`,
                  classes?.item,
                )}
                style={semanticStyles?.item}
              >
                {renderNavButton(entry, 'page', isDisabled)}
              </li>
            );
          })
        )}

        <li
          className={cx(
            `${prefixCls}-next`,
            nextDisabled && `${prefixCls}-disabled`,
          )}
          aria-disabled={nextDisabled}
        >
          {renderNavButton(
            Math.min(totalPages, current + 1),
            'next',
            nextDisabled,
          )}
        </li>

        {(shouldShowSizeChanger || showQuickJumper) && (
          <li className={`${prefixCls}-options`}>
            {renderSizeChanger()}
            {showQuickJumper && (
              <div className={`${prefixCls}-options-quick-jumper`}>
                {mergedLocale.jump_to}
                <input
                  type="text"
                  disabled={isDisabled}
                  value={jumpText}
                  onChange={(event) => setJumpText(event.target.value)}
                  onKeyUp={handleQuickJumpKey}
                  onBlur={commitQuickJump}
                />
                {mergedLocale.page}
                {typeof showQuickJumper === 'object' &&
                  showQuickJumper.goButton && (
                    <button
                      type="button"
                      className={`${prefixCls}-options-quick-jumper-button`}
                      disabled={isDisabled}
                      onClick={commitQuickJump}
                    >
                      {showQuickJumper.goButton === true
                        ? mergedLocale.jump_to_confirm
                        : showQuickJumper.goButton}
                    </button>
                  )}
              </div>
            )}
          </li>
        )}
      </ul>
    </div>
  );
}
