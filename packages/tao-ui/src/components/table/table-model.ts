import type { CSSProperties, Key } from 'react';
import type { SemanticClassNames, SemanticStyles } from '../../utils/semantic';
import type {
  SortOrder,
  TableColumn,
  TableProps,
  TableRecord,
  TableSemanticClassNames,
  TableSemanticPart,
  TableSemanticStyles,
} from './table-types';

export function getRowKey<T extends TableRecord>(
  record: T,
  rowKey: keyof T | ((record: T) => Key),
): Key {
  if (typeof rowKey === 'function') return rowKey(record);
  return record[rowKey] as Key;
}

/** Resolve selections in source order without indexing untouched pages on mount. */
export function createSelectedRows<T extends TableRecord>(
  records: T[],
  rowKey: TableProps<T>['rowKey'],
) {
  const positions = new Map<Key, number>();
  let sourceKeys: Key[] | undefined;
  return (
    selected: Set<Key>,
    pageKeys: Key[],
    page: T[],
    offset?: number,
  ): T[] => {
    if (!selected.size) return [];
    // A sparse selection can be ordered from the pages the user has visited.
    // For dense selections a linear pass costs less than sorting the indices.
    const sparse = selected.size * Math.log2(selected.size) < records.length;
    if (sparse) {
      for (let i = 0; i < pageKeys.length; i++) {
        const key = pageKeys[i];
        if (!selected.has(key) || positions.has(key)) continue;
        if (offset === undefined) {
          // Filtering and sorting preserve record identity. Limit indexOf to
          // one search per click and resolve bulk changes in one pass below.
          positions.set(key, records.indexOf(page[i]));
          break;
        }
        positions.set(key, offset + i);
      }
      const indices: number[] = [];
      let unknown = false;
      for (const key of selected) {
        const index = positions.get(key);
        if (index === undefined) {
          unknown = true;
          break;
        }
        if (index >= 0) indices.push(index);
      }
      if (!unknown)
        return indices.sort((a, b) => a - b).map((index) => records[index]);
      // A controlled key can be absent from this remote page. Remember misses
      // along with hits, but keep only the current selection from this scan.
      positions.clear();
      for (const key of selected) positions.set(key, -1);
    } else {
      sourceKeys ??= records.map((record) => getRowKey(record, rowKey));
    }
    const rows: T[] = [];
    for (let index = 0; index < records.length; index++) {
      const key = sourceKeys
        ? sourceKeys[index]
        : getRowKey(records[index], rowKey);
      if (!selected.has(key)) continue;
      if (sparse) positions.set(key, index);
      rows.push(records[index]);
    }
    return rows;
  };
}

export function getColKey<T extends TableRecord>(
  col: TableColumn<T>,
  index: number,
): string {
  return (
    col.key ?? (col.dataIndex == null ? String(index) : String(col.dataIndex))
  );
}

export function getCellValue<T extends TableRecord>(
  record: T,
  dataIndex?: keyof T,
): unknown {
  if (dataIndex == null) return undefined;
  return record[dataIndex];
}

export function resolveSemanticClassNames<T extends TableRecord>(
  classNames: TableSemanticClassNames<T> | undefined,
  props: TableProps<T>,
): SemanticClassNames<TableSemanticPart> {
  return typeof classNames === 'function'
    ? classNames({ props })
    : (classNames ?? {});
}

export function resolveSemanticStyles<T extends TableRecord>(
  styles: TableSemanticStyles<T> | undefined,
  props: TableProps<T>,
): SemanticStyles<TableSemanticPart> {
  return typeof styles === 'function' ? styles({ props }) : (styles ?? {});
}

export function resolveRowClassName<T extends TableRecord>(
  rowClassName: TableProps<T>['rowClassName'],
  record: T,
  index: number,
): string | undefined {
  return typeof rowClassName === 'function'
    ? rowClassName(record, index)
    : rowClassName;
}

export function resolveRowStyle<T extends TableRecord>(
  rowStyle: TableProps<T>['rowStyle'],
  record: T,
  index: number,
): CSSProperties | undefined {
  return typeof rowStyle === 'function' ? rowStyle(record, index) : rowStyle;
}

export function nextSortOrder(current: SortOrder): SortOrder {
  if (current === 'ascend') return 'descend';
  if (current === 'descend') return null;
  return 'ascend';
}
