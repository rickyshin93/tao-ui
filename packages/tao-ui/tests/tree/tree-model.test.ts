import { describe, expect, test } from '@rstest/core';
import {
  buildEntities,
  conductCheck,
  conductExpandParent,
  fillFieldNames,
  filterTreeData,
  flattenTree,
  formatStrategyKeys,
  getDescendantKeys,
  toggleConductedCheck,
} from '../../src/components/tree/tree-model';
import {
  getScrollTopForIndex,
  getVirtualRange,
} from '../../src/components/tree/virtual-list';

const fields = fillFieldNames();
const data = [
  {
    key: 'root',
    children: [
      { key: 'a', children: [{ key: 'a1' }, { key: 'a2' }] },
      { key: 'b' },
      { key: 'off', disabled: true },
    ],
  },
  { key: 'other' },
];
const entities = buildEntities(data, fields);

describe('tree entities', () => {
  test('records positions, levels and paths', () => {
    const a2 = entities.map.get('a2');
    expect(a2?.pos).toBe('0-0-0-1');
    expect(a2?.level).toBe(2);
    expect(a2?.nodes.map((node) => node.key)).toEqual(['root', 'a', 'a2']);
    expect(entities.list.map((entity) => entity.key)).toEqual([
      'root',
      'a',
      'a1',
      'a2',
      'b',
      'off',
      'other',
    ]);
  });

  test('honours custom field names', () => {
    const custom = buildEntities(
      [{ id: 1, kids: [{ id: 2 }] }],
      fillFieldNames({ key: 'id', children: 'kids' }),
    );
    expect(custom.map.get('2')?.parent?.key).toBe(1);
  });

  test('expand parent adds ancestors and keeps unknown keys', () => {
    expect(conductExpandParent(['a1', 'missing'], entities)).toEqual([
      'a1',
      'a',
      'root',
      'missing',
    ]);
  });

  test('flatten follows expanded keys and line markers', () => {
    const rows = flattenTree(entities, ['root']);
    expect(rows.map((row) => row.key)).toEqual([
      'root',
      'a',
      'b',
      'off',
      'other',
    ]);
    expect(rows[3].isEnd).toEqual([false, true]);
    expect(flattenTree(entities, true)).toHaveLength(7);
  });

  test('descendant keys', () => {
    expect(getDescendantKeys(entities, 'root')).toEqual([
      'a',
      'a1',
      'a2',
      'b',
      'off',
    ]);
  });
});

describe('conductCheck', () => {
  test('checking a parent fills enabled descendants', () => {
    const result = conductCheck(['root'], true, entities);
    expect(result.checkedKeys.sort()).toEqual(['a', 'a1', 'a2', 'b', 'root']);
    expect(result.halfCheckedKeys).toEqual([]);
  });

  test('checking every enabled child checks the parent', () => {
    expect(
      conductCheck(['a1', 'a2', 'b'], true, entities).checkedKeys,
    ).toContain('root');
  });

  test('partial children half-check ancestors', () => {
    const result = conductCheck(['a1'], true, entities);
    expect(result.checkedKeys).toEqual(['a1']);
    expect(result.halfCheckedKeys.sort()).toEqual(['a', 'root']);
  });

  test('unchecking a child clears checked ancestors', () => {
    const full = conductCheck(['root'], true, entities);
    const result = toggleConductedCheck(
      full.checkedKeys,
      'a1',
      false,
      entities,
    );
    expect(result.checkedKeys.sort()).toEqual(['a2', 'b']);
    expect(result.halfCheckedKeys.sort()).toEqual(['a', 'root']);
  });

  test('unchecking a parent clears its subtree', () => {
    const full = conductCheck(['root'], true, entities);
    expect(
      toggleConductedCheck(full.checkedKeys, 'root', false, entities),
    ).toEqual({ checkedKeys: [], halfCheckedKeys: [] });
  });

  test('ignores missing keys and normalizes key types', () => {
    const numeric = buildEntities([{ key: 1, children: [{ key: 2 }] }], fields);
    expect(conductCheck(['1', 'nope'], true, numeric).checkedKeys).toEqual([
      1, 2,
    ]);
  });
});

describe('checked strategy', () => {
  const checked = conductCheck(['root'], true, entities).checkedKeys;
  test('SHOW_PARENT keeps the topmost checked node', () => {
    expect(formatStrategyKeys(checked, 'SHOW_PARENT', entities)).toEqual([
      'root',
    ]);
  });
  test('SHOW_CHILD keeps the leaves', () => {
    expect(formatStrategyKeys(checked, 'SHOW_CHILD', entities).sort()).toEqual([
      'a1',
      'a2',
      'b',
    ]);
  });
  test('SHOW_ALL keeps everything', () => {
    expect(formatStrategyKeys(checked, 'SHOW_ALL', entities)).toEqual(checked);
  });
});

test('filterTreeData keeps matches with their ancestors', () => {
  const filtered = filterTreeData(
    data as { key: string; children?: unknown[] }[],
    (node) => node.key === 'a2',
    'children',
  );
  expect(filtered).toEqual([
    { key: 'root', children: [{ key: 'a', children: [{ key: 'a2' }] }] },
  ]);
});

describe('virtual list math', () => {
  test('range covers the viewport plus overscan', () => {
    expect(
      getVirtualRange({
        scrollTop: 320,
        height: 100,
        itemHeight: 32,
        count: 200,
        overscan: 2,
      }),
    ).toEqual({ start: 8, end: 17, offsetTop: 256, totalHeight: 6400 });
  });

  test('range clamps at both ends', () => {
    expect(
      getVirtualRange({ scrollTop: -5, height: 100, itemHeight: 25, count: 3 }),
    ).toMatchObject({ start: 0, end: 3 });
    expect(
      getVirtualRange({
        scrollTop: 99999,
        height: 100,
        itemHeight: 10,
        count: 50,
        overscan: 0,
      }),
    ).toMatchObject({ start: 40, end: 50 });
  });

  test('scroll alignment', () => {
    const base = { itemHeight: 20, height: 100, count: 100 };
    expect(
      getScrollTopForIndex({ ...base, index: 10, align: 'top', scrollTop: 0 }),
    ).toBe(200);
    expect(
      getScrollTopForIndex({
        ...base,
        index: 10,
        align: 'bottom',
        scrollTop: 0,
      }),
    ).toBe(120);
    expect(getScrollTopForIndex({ ...base, index: 2, scrollTop: 0 })).toBe(0);
    expect(getScrollTopForIndex({ ...base, index: 2, scrollTop: 100 })).toBe(
      40,
    );
    expect(
      getScrollTopForIndex({ ...base, index: 99, align: 'top', scrollTop: 0 }),
    ).toBe(1900);
  });
});
