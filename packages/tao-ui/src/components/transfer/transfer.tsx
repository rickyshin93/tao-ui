import {
  forwardRef,
  type ReactElement,
  type Ref,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTaoDirection } from '../../provider/tao-context';
import { useTaoConfig } from '../../provider/tao-provider';
import { mergeRefs } from '../../utils/refs';
import { cx } from '../../utils/semantic';
import { enabledKeys, TransferList } from './transfer-list';
import { TransferOperation, TransferSearch } from './transfer-parts';
import type {
  KeyWise,
  TransferDirection,
  TransferItem,
  TransferKey,
  TransferLocale,
  TransferProps,
  TransferRef,
} from './transfer-types';
import './transfer.css';

export type * from './transfer-types';

const EMPTY_DATA: never[] = [];
const EMPTY_KEYS: TransferKey[] = [];

function TransferRoot<T extends TransferItem>(
  props: TransferProps<T>,
  ref: Ref<TransferRef>,
) {
  const {
    prefixCls = 'tao-transfer',
    rootClassName,
    className,
    classNames,
    style,
    styles,
    listStyle,
    operationStyle,
    disabled,
    dataSource = EMPTY_DATA as T[],
    targetKeys = EMPTY_KEYS,
    selectedKeys,
    render,
    onChange,
    onSelectChange,
    titles,
    operations,
    actions,
    showSearch,
    filterOption,
    locale,
    footer,
    rowKey,
    onSearch,
    onScroll,
    children,
    showSelectAll = true,
    selectAllLabels = [],
    oneWay,
    pagination,
    status,
    selectionsIcon,
    ...rest
  } = props;
  const config = useTaoConfig();
  const resolvedDisabled = disabled ?? config.disabled;
  const text: TransferLocale = {
    titles: [config.locale.messages.source, config.locale.messages.target],
    searchPlaceholder: config.locale.searchPlaceholder,
    itemUnit: config.locale.messages.itemUnit,
    itemsUnit: config.locale.messages.itemsUnit,
    itemCount:
      locale?.itemUnit !== undefined || locale?.itemsUnit !== undefined
        ? undefined
        : config.locale.messages.itemCount,
    remove: config.locale.remove('').trim(),
    selectAll: config.locale.messages.selectAll,
    deselectAll: config.locale.messages.deselectAll,
    selectCurrent: config.locale.messages.selectCurrent,
    selectInvert: config.locale.messages.invertCurrent,
    removeAll: config.locale.messages.removeAll,
    removeCurrent: config.locale.messages.removeCurrent,
    ...locale,
  };
  const mergedProps = { ...props, disabled: resolvedDisabled };
  const classes =
    typeof classNames === 'function'
      ? classNames({ props: mergedProps })
      : classNames;
  const semanticStyles =
    typeof styles === 'function' ? styles({ props: mergedProps }) : styles;
  const root = useRef<HTMLDivElement>(null);
  const [direction, directionRef] = useTaoDirection(
    rest.dir === 'auto' || rest.dir === 'rtl' || rest.dir === 'ltr'
      ? rest.dir
      : undefined,
  );
  const mergedRootRef = useMemo(
    () => mergeRefs(root, directionRef),
    [directionRef],
  );
  useImperativeHandle(ref, () => ({ nativeElement: root.current! }));
  const [internalSelected, setSelected] = useState<TransferKey[]>([]);
  const selected = selectedKeys ?? internalSelected;
  const { records, recordMap } = useMemo(() => {
    const recordMap = new Map<TransferKey, KeyWise<T>>();
    const records = dataSource.map((record) => {
      const key = rowKey ? rowKey(record) : record.key;
      if (key == null)
        throw new Error('Transfer records require a key or a rowKey getter.');
      const item = rowKey ? { ...record, key } : (record as KeyWise<T>);
      recordMap.set(key, item);
      return item;
    });
    return { records, recordMap };
  }, [dataSource, rowKey]);
  const targetSet = useMemo(() => new Set(targetKeys), [targetKeys]);
  const source = useMemo(
    () =>
      targetSet.size
        ? records.filter((record) => !targetSet.has(record.key))
        : records,
    [records, targetSet],
  );
  const target = useMemo(
    () =>
      targetKeys
        .map((key) => recordMap.get(key))
        .filter((record): record is KeyWise<T> => !!record),
    [targetKeys, recordMap],
  );
  const { sourceSelected, targetSelected } = useMemo(() => {
    const left: TransferKey[] = [];
    const right: TransferKey[] = [];
    for (const key of selected) {
      if (targetSet.has(key)) right.push(key);
      else left.push(key);
    }
    return {
      sourceSelected: left.length ? left : EMPTY_KEYS,
      targetSelected: right.length ? right : EMPTY_KEYS,
    };
  }, [selected, targetSet]);
  const lastSelection = useRef<
    Partial<Record<TransferDirection, { key: TransferKey; items: T[] }>>
  >({});
  const updateSelection = (side: TransferDirection, next: TransferKey[]) => {
    const nextSource = side === 'left' ? next : sourceSelected;
    const nextTarget = side === 'right' ? next : targetSelected;
    if (selectedKeys === undefined) setSelected([...nextSource, ...nextTarget]);
    onSelectChange?.([...nextSource], [...nextTarget]);
  };
  const move = (
    side: TransferDirection,
    keys = side === 'right' ? sourceSelected : targetSelected,
  ) => {
    if (resolvedDisabled) return;
    const moveKeys = keys.filter((key) => {
      const record = recordMap.get(key);
      return (
        record && !record.disabled && targetSet.has(key) === (side === 'left')
      );
    });
    if (!moveKeys.length) return;
    const moveSet = new Set(moveKeys);
    const next =
      side === 'right'
        ? [...moveKeys, ...targetKeys]
        : targetKeys.filter((key) => !moveSet.has(key));
    const clearSide = side === 'right' ? 'left' : 'right';
    const previousSelection =
      side === 'right' ? sourceSelected : targetSelected;
    updateSelection(
      clearSide,
      previousSelection.filter((key) => !moveSet.has(key)),
    );
    lastSelection.current[clearSide] = undefined;
    onChange?.(next, side, moveKeys);
  };
  const renderSection = (side: TransferDirection) => {
    const left = side === 'left';
    const index = left ? 0 : 1;
    const sectionData = left ? source : target;
    const checked = left ? sourceSelected : targetSelected;
    const semanticSide = left ? 'source' : 'target';
    const canSelect = (key: TransferKey) => {
      const record = recordMap.get(key);
      return record != null && !record.disabled && targetSet.has(key) === !left;
    };
    return (
      <TransferList<T>
        {...text}
        prefixCls={`${prefixCls}-section`}
        style={
          typeof listStyle === 'function'
            ? listStyle({ direction: side })
            : listStyle
        }
        classNames={{ ...classes, ...classes?.[semanticSide] }}
        styles={{ ...semanticStyles, ...semanticStyles?.[semanticSide] }}
        titleText={titles?.[index] ?? text.titles?.[index]}
        dataSource={sectionData}
        checkedKeys={checked}
        disabled={resolvedDisabled}
        direction={side}
        render={render}
        filterOption={filterOption}
        showSearch={showSearch}
        showSelectAll={showSelectAll}
        selectAllLabel={selectAllLabels[index]}
        showRemove={!left && oneWay}
        pagination={children ? false : pagination}
        selectionsIcon={selectionsIcon}
        footer={footer}
        renderList={children}
        onScroll={(event) => onScroll?.(side, event)}
        handleFilter={(event) => {
          lastSelection.current[side] = undefined;
          onSearch?.(side, event.target.value);
        }}
        handleClear={() => {
          lastSelection.current[side] = undefined;
          onSearch?.(side, '');
        }}
        onItemSelect={(key, check, event, filteredItems = sectionData) => {
          if (resolvedDisabled || !canSelect(key)) return;
          const previous = lastSelection.current[side];
          const selection = new Set(checked);
          let keys = [key];
          if (event?.shiftKey && previous) {
            const enabled = enabledKeys(filteredItems).filter(canSelect);
            const prior =
              previous.items === filteredItems
                ? enabled
                : enabledKeys(previous.items);
            const sameData =
              prior === enabled ||
              (prior.length === enabled.length &&
                prior.every((value, i) => value === enabled[i]));
            const start = enabled.indexOf(previous.key);
            const end = enabled.indexOf(key);
            if (sameData && start >= 0 && end >= 0)
              keys = enabled.slice(
                Math.min(start, end),
                Math.max(start, end) + 1,
              );
          }
          for (const value of keys) {
            if (check) selection.add(value);
            else selection.delete(value);
          }
          lastSelection.current[side] = { key, items: filteredItems };
          updateSelection(side, [...selection]);
        }}
        onItemSelectAll={(keys, check) => {
          if (resolvedDisabled) return;
          const previouslyChecked = new Set(checked);
          const selection =
            check === 'replace' ? new Set<TransferKey>() : previouslyChecked;
          for (const key of keys) {
            if (!check) {
              selection.delete(key);
              continue;
            }
            if (previouslyChecked.has(key) || canSelect(key)) {
              selection.add(key);
            }
          }
          updateSelection(side, [...selection]);
          lastSelection.current[side] = undefined;
        }}
        onItemRemove={(keys) => move('left', keys)}
      />
    );
  };
  return (
    <div
      {...rest}
      ref={mergedRootRef}
      dir={rest.dir === 'auto' ? 'auto' : direction}
      data-tao-transfer=""
      data-tao-disabled={resolvedDisabled ? '' : undefined}
      data-tao-status={status}
      className={cx(prefixCls, classes?.root, rootClassName, className)}
      style={{ ...semanticStyles?.root, ...style }}
    >
      {renderSection('left')}
      <TransferOperation
        actions={actions ?? operations ?? []}
        moveToLeft={() => move('left')}
        moveToRight={() => move('right')}
        leftActive={targetSelected.some(
          (key) => recordMap.has(key) && !recordMap.get(key)?.disabled,
        )}
        rightActive={sourceSelected.some(
          (key) => recordMap.has(key) && !recordMap.get(key)?.disabled,
        )}
        disabled={resolvedDisabled}
        oneWay={oneWay}
        direction={direction}
        className={classes?.actions}
        style={{ ...operationStyle, ...semanticStyles?.actions }}
      />
      {renderSection('right')}
    </div>
  );
}
export const Transfer = Object.assign(
  forwardRef(TransferRoot) as <T extends TransferItem = TransferItem>(
    props: TransferProps<T> & { ref?: Ref<TransferRef> },
  ) => ReactElement,
  { List: TransferList, Search: TransferSearch, Operation: TransferOperation },
);
