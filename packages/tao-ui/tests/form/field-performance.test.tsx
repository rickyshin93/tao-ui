import { expect, rstest, test } from '@rstest/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { Form, type FormInstance } from '../../src/components/form';
import {
  type FieldEntity,
  FormStore,
} from '../../src/components/form/form-store';
import { setByPath } from '../../src/components/form/path-utils';

test('single-field edits neither inspect sibling registrations nor build a form snapshot', () => {
  const store = new FormStore<{ group: string[]; other: string }>();
  const visited = rstest.fn();
  const watched = rstest.fn();
  const fields = Array.from({ length: 256 }, (_, i) => {
    const path: ['group', number] = ['group', i];
    const entity = {
      getNamePath: () => {
        visited();
        return path;
      },
      getRules: () => [],
      getValidateTrigger: () => false,
      getValidateFirst: () => undefined,
      getMessageVariables: () => undefined,
      getInitialValue: () => undefined,
      hasInitialValue: () => false,
      isListField: () => false,
      isList: () => false,
      isPreserve: () => true,
      onStoreChange: visited,
      onMetaChange: visited,
    } satisfies FieldEntity;
    store.registerWatch(path, watched);
    store.registerField(entity);
    return entity;
  });
  const snapshot = rstest.spyOn(store, 'getFieldsValue');
  visited.mockClear();
  store.dispatchValueChange(['other'], 'edited');
  expect(visited).not.toHaveBeenCalled();
  expect(watched).not.toHaveBeenCalled();
  expect(snapshot).not.toHaveBeenCalled();
  store.setFieldValue(['group', 7], 'seven');
  expect(watched).toHaveBeenCalledTimes(1);
  expect(store.getFieldValue(fields[7].getNamePath())).toBe('seven');
});

test('leaf writes do not enumerate the root or any sibling keys', () => {
  const iterated = rstest.fn(() => []);
  const child = new Proxy<Record<string, unknown>>({}, { ownKeys: iterated });
  const root = new Proxy({ child }, { ownKeys: iterated });
  setByPath(root, ['child', 'name'], 'value');
  expect(child.name).toBe('value');
  expect(iterated).not.toHaveBeenCalled();
});

test('nested edits keep caller-owned values, previously returned values and comparator snapshots isolated', () => {
  const initial = { profile: { name: 'old' } };
  const store = new FormStore<typeof initial>();
  store.setFieldsValue(initial);
  const previous = store.getFieldValue('profile');
  store.setFieldValue(['profile', 'name'], 'new');
  expect(initial.profile.name).toBe('old');
  expect(previous.name).toBe('old');

  const compare = rstest.fn(() => true);
  render(
    <Form initialValues={initial}>
      <Form.Item noStyle name={['profile', 'name']}>
        <input aria-label="Name" />
      </Form.Item>
      <Form.Item shouldUpdate={compare}>{() => null}</Form.Item>
    </Form>,
  );
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'new' } });
  expect(compare.mock.calls[0]).toMatchObject([
    { profile: { name: 'old' } },
    { profile: { name: 'new' } },
    { source: 'valueUpdate' },
  ]);
  expect(initial.profile.name).toBe('old');
});

test('a field can change its dependency path without resetting its own value', () => {
  const renderDep = rstest.fn(() => null);
  const form = (dep: string) => (
    <Form initialValues={{ a: '', b: '' }}>
      <Form.Item name="a">
        <input aria-label="A" />
      </Form.Item>
      <Form.Item name="b">
        <input aria-label="B" />
      </Form.Item>
      <Form.Item dependencies={[dep]}>{renderDep}</Form.Item>
    </Form>
  );
  const view = render(form('a'));
  view.rerender(form('b'));
  renderDep.mockClear();
  fireEvent.change(screen.getByRole('textbox', { name: 'A' }), {
    target: { value: 'one' },
  });
  expect(renderDep).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole('textbox', { name: 'B' }), {
    target: { value: 'two' },
  });
  expect(renderDep).toHaveBeenCalled();
});

test('whole-form validation reuses one detached snapshot until a value changes', async () => {
  const ref = createRef<FormInstance>();
  const snapshots = new Set<object>();
  const initialValues = { a: 'a', b: 'b', c: 'c' };
  render(
    <Form ref={ref} initialValues={initialValues}>
      {Object.keys(initialValues).map((key) => (
        <Form.Item key={key} name={key}>
          <input />
        </Form.Item>
      ))}
      <Form.Item
        shouldUpdate={(_, next) => {
          snapshots.add(next);
          return false;
        }}
      >
        {() => null}
      </Form.Item>
    </Form>,
  );
  snapshots.clear();
  await act(async () => {
    await ref.current!.validateFields();
  });
  expect(snapshots.size).toBe(1);
  const [first] = snapshots;
  act(() => ref.current!.setFieldValue('b', 'changed'));
  await act(async () => {
    await ref.current!.validateFields();
  });
  expect(snapshots.size).toBe(2);
  expect(first).toEqual(initialValues);
  expect([...snapshots].at(-1)).toEqual({ ...initialValues, b: 'changed' });
});

test('whole-form validation notifies observers once for fields that finish together', async () => {
  const form = createRef<FormInstance>();
  const compare = rstest.fn(() => false);
  const rules = [{ required: true, message: 'Required' }];
  let finishSlow = () => {};
  const slowRules = [
    {
      validator: () =>
        new Promise<void>((resolve) => {
          finishSlow = resolve;
        }),
    },
  ];
  render(
    <Form ref={form}>
      {['first', 'second', 'third'].map((name) => (
        <Form.Item key={name} name={name} label={name} rules={rules}>
          <input />
        </Form.Item>
      ))}
      <Form.Item name="slow" rules={slowRules} noStyle>
        <input />
      </Form.Item>
      <Form.Item shouldUpdate={compare} noStyle>
        {() => null}
      </Form.Item>
    </Form>,
  );
  compare.mockClear();
  let validation: Promise<unknown> | undefined;
  await act(async () => {
    validation = form.current!.validateFields().catch((error) => error);
  });
  expect(screen.getAllByText('Required')).toHaveLength(3);
  expect(form.current!.isFieldValidating('slow')).toBe(true);
  expect(compare).toHaveBeenCalledTimes(1);

  await act(async () => {
    finishSlow();
    await validation;
  });
  expect(form.current!.isFieldValidating('slow')).toBe(false);
  expect(compare).toHaveBeenCalledTimes(2);
  expect(await validation).toMatchObject({
    errorFields: ['first', 'second', 'third'].map((name) => ({
      name: [name],
      errors: ['Required'],
    })),
  });
});

test('an unnamed dependency follows its input without notifying unrelated named fields', () => {
  const unrelated = rstest.fn(() => null);
  const renderDependency = rstest.fn(() => null);
  render(
    <Form>
      <Form.Item name="source" noStyle>
        <input aria-label="Source" />
      </Form.Item>
      <Form.Item name="unrelated" noStyle>
        {unrelated}
      </Form.Item>
      <Form.Item dependencies={['source']}>{renderDependency}</Form.Item>
    </Form>,
  );
  unrelated.mockClear();
  renderDependency.mockClear();
  fireEvent.change(screen.getByLabelText('Source'), {
    target: { value: 'one' },
  });
  expect(renderDependency).toHaveBeenCalled();
  expect(unrelated).not.toHaveBeenCalled();
});

test('moving list rows only remaps their metadata including nested unmounted fields', () => {
  const store = new FormStore<{
    rows: (string | { child: string[] })[];
    elsewhere: string[];
  }>();
  store.setFieldValue('rows', ['a', 'b']);
  store.setFields([
    { name: ['elsewhere', 0], errors: ['other'] },
    { name: ['rows', 0, 'child', 2], warnings: ['nested'] },
    { name: ['rows', 1], errors: ['b'] },
  ]);
  const parse = rstest.spyOn(JSON, 'parse');
  try {
    store.listMove(['rows'], 0, 1);
    expect(parse.mock.calls.some(([key]) => key.includes('elsewhere'))).toBe(
      false,
    );
    expect(store.getFieldWarning(['rows', 1, 'child', 2])).toEqual(['nested']);
    expect(store.getFieldError(['rows', 0])).toEqual(['b']);
    store.listRemove(['rows'], 0);
    expect(store.getFieldWarning(['rows', 0, 'child', 2])).toEqual(['nested']);
    expect(store.getFieldError(['elsewhere', 0])).toEqual(['other']);
  } finally {
    parse.mockRestore();
  }
});

test('validation reads an overlapping rule-free payload only for the detached result', async () => {
  const ref = createRef<FormInstance>();
  const Sink = () => null;
  render(
    <Form ref={ref} initialValues={{ group: { person: { leaf: 42 } } }}>
      <Form.Item noStyle name={['group', 'person']}>
        <Sink />
      </Form.Item>
      <Form.Item noStyle name="group">
        <Sink />
      </Form.Item>
    </Form>,
  );
  const keys = Object.keys;
  let reads = 0;
  const spy = rstest.spyOn(Object, 'keys').mockImplementation((value) => {
    if (value && Object.hasOwn(value, 'leaf')) reads++;
    return keys(value);
  });
  try {
    for (const options of [{ validateOnly: true }, {}]) {
      reads = 0;
      let result: { group: { person: { leaf: number } } };
      await act(async () => {
        result = await ref.current!.validateFields(options);
      });
      expect(reads).toBe(1);
      result!.group.person.leaf = 0;
      expect(ref.current!.getFieldValue(['group', 'person', 'leaf'])).toBe(42);
    }
  } finally {
    spy.mockRestore();
  }
});

test('mounting a form does not reseed an unchanged initialValues object in the effect', () => {
  let reads = 0;
  const first = {
    get value() {
      reads++;
      return 'a';
    },
  };
  const ref = createRef<FormInstance>();
  const view = render(<Form ref={ref} initialValues={first} />);
  expect(reads).toBe(1);
  view.rerender(<Form ref={ref} initialValues={{ value: 'b' }} />);
  act(() => ref.current!.resetFields());
  expect(ref.current!.getFieldValue('value')).toBe('b');
});

test('equal inline field and watch paths keep their registrations across a parent update', () => {
  function Watch({ path }: { path: string[] }) {
    return <output>{Form.useWatch(path)}</output>;
  }
  const ref = createRef<FormInstance>();
  const view = (key: string) => (
    <Form ref={ref} initialValues={{ group: { a: 'A', b: 'B' } }}>
      <Form.Item noStyle name={['group', key]}>
        <input />
      </Form.Item>
      <Watch path={['group', key]} />
    </Form>
  );
  const { rerender, container } = render(view('a'));
  const fields = rstest.spyOn(FormStore.prototype, 'registerField'),
    watches = rstest.spyOn(FormStore.prototype, 'registerWatch');
  try {
    rerender(view('a'));
    expect(fields).not.toHaveBeenCalled();
    expect(watches).not.toHaveBeenCalled();
    rerender(view('b'));
    expect(container.querySelector('output')).toHaveTextContent('B');
    act(() => ref.current!.setFieldValue(['group', 'b'], 'updated'));
    expect(screen.getByRole('textbox')).toHaveValue('updated');
    expect(container.querySelector('output')).toHaveTextContent('updated');
  } finally {
    fields.mockRestore();
    watches.mockRestore();
  }
});

test('provider registry snapshots survive later registrations and removals', () => {
  const changed = rstest.fn();
  const view = (withOther: boolean) => (
    <Form.Provider onFormChange={changed}>
      <Form name="first">
        <Form.Item name="v" noStyle>
          <input />
        </Form.Item>
      </Form>
      {withOther && <Form name="__proto__" component={false} />}
    </Form.Provider>
  );
  const { rerender } = render(view(false));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'one' } });
  const first = changed.mock.lastCall![1].forms;
  rerender(view(true));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'two' } });
  const both = changed.mock.lastCall![1].forms;
  expect(Object.keys(first)).toEqual(['first']);
  expect(Object.keys(both)).toEqual(['first', '__proto__']);
  rerender(view(false));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'three' } });
  expect(Object.keys(changed.mock.lastCall![1].forms)).toEqual(['first']);
  expect(Object.hasOwn(both, '__proto__')).toBe(true);
});

test('positive aggregate metadata queries stop at the first matching registration', () => {
  const store = new FormStore();
  const visits = rstest.fn();
  for (const name of ['first', 'other']) {
    const path = [name];
    store.registerField({
      getNamePath: () => {
        visits(name);
        return path;
      },
      getRules: () => [],
      getValidateTrigger: () => false,
      getValidateFirst: () => undefined,
      getMessageVariables: () => undefined,
      getInitialValue: () => undefined,
      hasInitialValue: () => false,
      isListField: () => false,
      isList: () => false,
      isPreserve: () => true,
      onStoreChange: () => {},
    });
  }
  store.setFields([{ name: 'first', touched: true, validating: true }]);
  visits.mockClear();
  expect(store.isFieldsTouched()).toBe(true);
  expect(store.isFieldsValidating()).toBe(true);
  expect(visits.mock.calls.flat()).not.toContain('other');
  expect(store.isFieldsTouched(true)).toBe(false);
  expect(store.isFieldsValidating(['other'])).toBe(false);
});

test('new comparator subscriptions share the initial detached snapshot', () => {
  const seen = new Set<object>();
  const compare = (prev: object) => {
    seen.add(prev);
    return false;
  };
  const ref = createRef<FormInstance>();
  render(
    <Form ref={ref} initialValues={{ a: 1 }}>
      <Form.Item shouldUpdate={compare}>{() => null}</Form.Item>
      <Form.Item shouldUpdate={compare}>{() => null}</Form.Item>
    </Form>,
  );
  act(() => ref.current!.setFieldValue('a', 2));
  expect(seen.size).toBe(1);
  expect([...seen][0]).toEqual({ a: 1 });
});

test('a wide nested batch reaches the last watched field after merging the values', () => {
  const store = new FormStore<{ group: Record<string, number> }>();
  const count = 160_000;
  const last: ['group', string] = ['group', String(count - 1)];
  const notify = rstest.fn();
  store.registerWatch(last, notify);
  store.setFieldsValue({
    group: Object.fromEntries(
      Array.from({ length: count }, (_, i) => [String(i), i]),
    ),
  });
  expect(store.getFieldValue(last)).toBe(count - 1);
  expect(notify).toHaveBeenCalledTimes(1);
});

test('setFieldsValue reads a merged partial object once and invalidates replaced descendants', () => {
  const form = createRef<FormInstance>();
  const ownKeys = rstest.fn(Reflect.ownKeys);
  const untouched = rstest.fn();
  function Watched() {
    const removed = Form.useWatch(['replace', 0]);
    const next = Form.useWatch(['merge', 'changed']);
    return (
      <output>
        {String(removed)}/{String(next)}
      </output>
    );
  }
  render(
    <Form ref={form} initialValues={{ merge: { changed: 1 }, replace: ['old'] }}>
      <Watched />
      <Form.Item name={['merge', 'unrelated']} noStyle>
        {() => {
          untouched();
          return null;
        }}
      </Form.Item>
    </Form>,
  );
  untouched.mockClear();
  act(() => {
    form.current!.setFieldsValue({
      merge: new Proxy({ changed: 2 }, { ownKeys }),
      replace: { other: 3 },
    });
  });
  expect(ownKeys).toHaveBeenCalledTimes(1);
  expect(untouched).not.toHaveBeenCalled();
  expect(screen.getByRole('status')).toHaveTextContent('undefined/2');
});

test('overlapping projections preserve key order and ignore missing descendants', () => {
  const store = new FormStore();
  store.setFieldsValue({
    profile: { name: undefined, extra: true },
    note: undefined,
  });
  const missingFirst = store.getFieldsValue([
    ['profile', 'missing'],
    'note',
    'profile',
  ]);
  expect(Object.keys(missingFirst)).toEqual(['note', 'profile']);
  const presentFirst = store.getFieldsValue([
    ['profile', 'name'],
    'note',
    'profile',
  ]);
  expect(Object.keys(presentFirst)).toEqual(['profile', 'note']);
  expect(presentFirst.profile).toStrictEqual({ name: undefined, extra: true });
});

test('field projections read an own value once and distinguish undefined from missing', () => {
  const store = new FormStore<{
    row: { present?: undefined; missing?: string; inherited: boolean };
  }>();
  const read = rstest.fn(() => undefined);
  class Row {
    get inherited() {
      return true;
    }
  }
  const row = Object.defineProperty(new Row(), 'present', { get: read });
  store.instance.setFieldsValue({ row });

  const values = store.instance.getFieldsValue([
    ['row', 'present'],
    ['row', 'missing'],
    ['row', 'inherited'],
  ]);

  expect(values).toStrictEqual({ row: { present: undefined } });
  expect(read).toHaveBeenCalledTimes(1);
});

test('reading sibling list fields does not construct unrequested ancestor paths', () => {
  const store = new FormStore<{ rows: { id: number }[] }>();
  const rows = Array.from({ length: 16 }, (_, id) => ({ id }));
  store.instance.setFieldsValue({ rows });
  const paths = rows.map<['rows', number, 'id']>((_, index) => [
    'rows',
    index,
    'id',
  ]);
  const stringify = rstest.spyOn(JSON, 'stringify');
  try {
    const values = store.instance.getFieldsValue(paths);
    const serialized = stringify.mock.calls.map(([path]) => path);
    expect(values).toEqual({ rows });
    expect(
      serialized.some((path) => Array.isArray(path) && path.length < 3),
    ).toBe(false);
  } finally {
    stringify.mockRestore();
  }
});

test('onValuesChange reuses mounted paths but returns fresh values after edits and field changes', () => {
  const changed = rstest.fn();
  const ref = createRef<FormInstance>();
  const view = (key?: string) => (
    <Form
      ref={ref}
      initialValues={{ note: '', rows: [{ a: 'A', b: 'B' }] }}
      onValuesChange={changed}
    >
      <Form.Item noStyle name="note">
        <input />
      </Form.Item>
      {key && (
        <Form.Item noStyle name={['rows', 0, key]}>
          {() => null}
        </Form.Item>
      )}
    </Form>
  );
  const { rerender } = render(view('a'));
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: 'one' } });
  const first = changed.mock.lastCall![1];
  first.rows[0].a = 'mutated';
  const stringify = rstest.spyOn(JSON, 'stringify');
  try {
    fireEvent.change(input, { target: { value: 'two' } });
    expect(stringify).not.toHaveBeenCalledWith(['rows', 0, 'a']);
  } finally {
    stringify.mockRestore();
  }
  expect(first.note).toBe('one');
  expect(changed.mock.lastCall![1]).toEqual({
    note: 'two',
    rows: [{ a: 'A' }],
  });
  expect(
    ref.current!.getFieldsValue({ filter: (meta) => !!meta?.touched }),
  ).toEqual({ note: 'two' });
  rerender(view());
  expect(ref.current!.getFieldsValue()).toEqual({ note: 'two' });
  rerender(view('b'));
  fireEvent.change(input, { target: { value: 'three' } });
  expect(changed.mock.lastCall![1]).toEqual({
    note: 'three',
    rows: [{ b: 'B' }],
  });
});

test('mounted parent order tracks missing and present children across writes', () => {
  const ref = createRef<FormInstance>();
  render(
    <Form ref={ref} initialValues={{ note: 'N', profile: { extra: true } }}>
      <Form.Item noStyle name={['profile', 'name']}>
        {() => null}
      </Form.Item>
      <Form.Item noStyle name="note">
        {() => null}
      </Form.Item>
      <Form.Item noStyle name="profile">
        {() => null}
      </Form.Item>
    </Form>,
  );
  const keys = () => Object.keys(ref.current!.getFieldsValue());
  expect(keys()).toEqual(['note', 'profile']);
  act(() => ref.current!.setFieldValue(['profile', 'name'], undefined));
  expect(keys()).toEqual(['profile', 'note']);
  act(() => ref.current!.resetFields());
  expect(keys()).toEqual(['note', 'profile']);
});

test('setFields compares the complete batch once and reports final metadata', () => {
  const form = createRef<FormInstance>();
  const compare = rstest.fn(() => false);
  const change = rstest.fn();
  render(
    <Form ref={form} initialValues={{ a: 1, b: 2 }} onFieldsChange={change}>
      <Form.Item name="a" noStyle>
        <input />
      </Form.Item>
      <Form.Item name="b" noStyle>
        <input />
      </Form.Item>
      <Form.Item shouldUpdate={compare}>{() => null}</Form.Item>
    </Form>,
  );
  act(() =>
    form.current!.setFields([
      { name: 'a', value: 3 },
      { name: 'b', value: 4, errors: ['invalid'] },
    ]),
  );
  expect(compare.mock.calls).toEqual([
    [{ a: 1, b: 2 }, { a: 3, b: 4 }, { source: 'setField' }],
  ]);
  expect(change).toHaveBeenCalledTimes(1);
  expect(change.mock.calls[0][0]).toMatchObject([
    { name: ['a'], value: 3 },
    { name: ['b'], value: 4, errors: ['invalid'] },
  ]);
});

test('selectors skip unrelated existing keys and isolate mutable input, returned values and key additions', () => {
  const form = createRef<FormInstance>();
  const mutate = rstest.fn((v: { group: number[] }) => v.group.reverse()[0]);
  const first = rstest.fn((v: { group: number[] }) => v.group[0]);
  function Values() {
    const reversed = Form.useWatch(mutate);
    const original = Form.useWatch(first);
    const keys = Form.useWatch((v: object) => Object.keys(v).join(','));
    return (
      <output>
        {reversed}/{original}/{keys}
      </output>
    );
  }
  render(
    <Form ref={form} initialValues={{ group: [1, 2], other: 0 }}>
      <Values />
    </Form>,
  );
  mutate.mockClear();
  first.mockClear();
  act(() => form.current!.setFieldValue('other', 1));
  expect(mutate).not.toHaveBeenCalled();
  expect(first).not.toHaveBeenCalled();
  expect(form.current!.getFieldValue('group')).toEqual([1, 2]);
  act(() => form.current!.setFieldValue(['group', 0], 8));
  expect(screen.getByRole('status')).toHaveTextContent('2/8/group,other');
  act(() => form.current!.setFieldValue('new', true));
  expect(screen.getByRole('status')).toHaveTextContent('group,other,new');
});

test('append keeps old rows idle while notifying length, the new row and list validation', async () => {
  const form = createRef<FormInstance>();
  const oldRow = rstest.fn(() => null);
  const row = (
    <Form.Item name={0} noStyle>
      {oldRow}
    </Form.Item>
  );
  function Watched() {
    const length = Form.useWatch(['rows', 'length']);
    const next = Form.useWatch(['rows', 1]);
    return (
      <output>
        {length}/{next}
      </output>
    );
  }
  render(
    <Form ref={form} initialValues={{ rows: ['a'] }}>
      <Form.List
        name="rows"
        rules={[{ type: 'array', max: 1, message: 'too many' }]}
      >
        {(_, ops, meta) => (
          <>
            {row}
            <button type="button" onClick={() => ops.add('b')}>
              Append
            </button>
            {meta.errors.join(',')}
          </>
        )}
      </Form.List>
      <Watched />
    </Form>,
  );
  oldRow.mockClear();
  await act(async () => {
    fireEvent.click(screen.getByText('Append'));
  });
  expect(oldRow).not.toHaveBeenCalled();
  expect(screen.getByRole('status')).toHaveTextContent('2/b');
  expect(screen.getByText('too many')).toBeInTheDocument();
});

test('nested list operations update their controls without rendering the outer list', async () => {
  const form = createRef<FormInstance>();
  const outerRender = rstest.fn();
  render(
    <Form ref={form} initialValues={{ groups: [{ items: ['first', 'second'] }] }}>
      <Form.List name="groups">
        {(groups, outer) => {
          outerRender();
          return groups.map((group) => (
            <div key={group.key}>
              <Form.List name={[group.name, 'items']}>
                {(items, operations) => (
                  <>
                    {items.map((item) => (
                      <Form.Item key={item.key} name={item.name} noStyle>
                        <input />
                      </Form.Item>
                    ))}
                    <button
                      type="button"
                      onClick={() => operations.add('third')}
                    >
                      Add
                    </button>
                    <button type="button" onClick={() => operations.move(2, 0)}>
                      Move
                    </button>
                    <button type="button" onClick={() => operations.remove(1)}>
                      Remove item
                    </button>
                  </>
                )}
              </Form.List>
              <button type="button" onClick={() => outer.remove(group.name)}>
                Remove group
              </button>
            </div>
          ));
        }}
      </Form.List>
    </Form>,
  );
  outerRender.mockClear();
  const items = () => form.current!.getFieldsValue().groups[0].items;
  expect(items()).toEqual(['first', 'second']);
  await act(async () => {
    fireEvent.click(screen.getByText('Add'));
  });
  expect(items()).toEqual(['first', 'second', 'third']);
  fireEvent.click(screen.getByText('Move'));
  fireEvent.click(screen.getByText('Remove item'));
  expect(items()).toEqual(['third', 'second']);
  expect(
    screen.getAllByRole<HTMLInputElement>('textbox').map((input) => input.value),
  ).toEqual(['third', 'second']);
  expect(outerRender).not.toHaveBeenCalled();

  act(() => {
    form.current!.setFieldsValue({ other: true, groups: [{ items: ['reset'] }] });
  });
  expect(screen.getByRole('textbox')).toHaveValue('reset');
  expect(outerRender).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByText('Remove group'));
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(form.current!.getFieldsValue()).toEqual({ groups: [] });
  expect(outerRender).toHaveBeenCalledTimes(2);
});

test('array validators overlap, including sparse slots, and preserve error order', async () => {
  const form = createRef<FormInstance>();
  const releases: (() => void)[] = [];
  const rows = new Array<string>(3);
  rows[0] = 'a';
  rows[2] = 'c';
  render(
    <Form ref={form} initialValues={{ rows }}>
      <Form.Item
        name="rows"
        rules={[
          {
            type: 'array',
            defaultField: {
              validator: (_rule, v) =>
                new Promise<void>((_, reject) => {
                  releases.push(() => reject(new Error(String(v))));
                }),
            },
          },
        ]}
      >
        {() => null}
      </Form.Item>
    </Form>,
  );
  const result = form
    .current!.validateFields({ validateOnly: true })
    .catch((e) => e);
  expect(releases).toHaveLength(3);
  for (const release of releases.reverse()) release();
  expect((await result).errorFields[0].errors).toEqual(['a', 'undefined', 'c']);
});

test('objects returned by selectors are independent and retain historical values', () => {
  const form = createRef<FormInstance>();
  let selected: { value: number } | undefined;
  function Selected() {
    selected = Form.useWatch(
      (values: { group: { value: number } }) => values.group,
    );
    return null;
  }
  render(
    <Form ref={form} initialValues={{ group: { value: 1 } }}>
      <Selected />
    </Form>,
  );
  const original = selected!;
  original.value = 9;
  expect(form.current!.getFieldValue(['group', 'value'])).toBe(1);
  act(() => form.current!.setFieldValue(['group', 'value'], 2));
  expect(selected).toEqual({ value: 2 });
  expect(original).toEqual({ value: 9 });
});

test('large arrays keep a bounded pool of validators and visit every index', async () => {
  const ref = createRef<FormInstance>();
  let active = 0,
    peak = 0,
    calls = 0;
  const rows = Array.from({ length: 64 }, (_, i) => i);
  render(
    <Form ref={ref} initialValues={{ rows }}>
      <Form.Item
        name="rows"
        rules={[
          {
            type: 'array',
            defaultField: {
              validator: async () => {
                calls++;
                active++;
                peak = Math.max(active, peak);
                await Promise.resolve();
                active--;
              },
            },
          },
        ]}
      >
        {() => null}
      </Form.Item>
    </Form>,
  );
  await expect(
    ref.current!.validateFields({ validateOnly: true }),
  ).resolves.toEqual({ rows });
  expect(calls).toBe(rows.length);
  expect(peak).toBeGreaterThan(1);
  expect(peak).toBeLessThan(rows.length);
});

test('setFields notifies value watchers only for entries carrying a value', () => {
  const form = createRef<FormInstance>();
  const items = rstest.fn((values) => values.items.length);
  const other = rstest.fn((values) => values.other);
  function Watch() {
    return (
      <output>
        {Form.useWatch(items)} / {Form.useWatch(other)}
      </output>
    );
  }
  render(
    <Form ref={form} initialValues={{ items: ['a'], other: 'old' }}>
      <Form.Item name="items" label="Items">
        {() => <span />}
      </Form.Item>
      <Watch />
    </Form>,
  );
  items.mockClear();
  other.mockClear();
  act(() => form.current!.setFields([{ name: 'items', errors: ['Invalid'] }]));
  expect(screen.getByText('Invalid')).toBeInTheDocument();
  expect(items).not.toHaveBeenCalled();
  act(() =>
    form.current!.setFields([
      { name: 'items', errors: [] },
      { name: 'other', value: 'new' },
    ]),
  );
  expect(items).not.toHaveBeenCalled();
  expect(other).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Invalid')).toBeNull();
  expect(screen.getByRole('status')).toHaveTextContent('1 / new');
});

test('controlled fields notify changed items and reapply owner values after a local edit', () => {
  const form = createRef<FormInstance>();
  const sibling = rstest.fn(() => <input aria-label="sibling" />);
  const items = (
    <>
      <Form.Item name="first">
        <input aria-label="first" />
      </Form.Item>
      <Form.Item name="sibling">{sibling}</Form.Item>
    </>
  );
  const tree = (first: string, errors: string[] = []) => (
    <Form
      ref={form}
      fields={[
        { name: 'first', value: first },
        {
          name: 'sibling',
          value: 'owner',
          errors,
          warnings: [],
          touched: false,
        },
        { name: 'missing', value: undefined },
      ]}
    >
      {items}
    </Form>
  );
  const view = render(tree('one'));
  sibling.mockClear();
  view.rerender(tree('two'));
  expect(screen.getByLabelText('first')).toHaveValue('two');
  expect(sibling).not.toHaveBeenCalled();
  expect(Object.hasOwn(form.current!.getFieldsValue(true), 'missing')).toBe(
    true,
  );
  fireEvent.change(screen.getByLabelText('sibling'), {
    target: { value: 'local' },
  });
  view.rerender(tree('two', ['Rejected']));
  expect(screen.getByLabelText('sibling')).toHaveValue('owner');
  expect(screen.getByText('Rejected')).toBeInTheDocument();
  expect(form.current!.isFieldTouched('sibling')).toBe(false);
});

test('dependent fields that finish together notify observers once while a slow rule stays pending', async () => {
  const form = createRef<FormInstance>();
  const finishes = rstest.fn();
  let finishSlow = () => {};
  const slow = {
    validator: () =>
      new Promise<void>((resolve) => {
        finishSlow = resolve;
      }),
  };
  render(
    <Form ref={form}>
      {['a', 'b', 'slow'].map((name) => (
        <Form.Item
          key={name}
          name={name}
          dependencies={['primary']}
          rules={
            name === 'slow' ? [slow] : [{ required: true, message: 'Required' }]
          }
        >
          <input />
        </Form.Item>
      ))}
      <Form.Item
        shouldUpdate={(_, __, { source }) => {
          if (source === 'validateFinish') finishes();
          return false;
        }}
      >
        {() => null}
      </Form.Item>
    </Form>,
  );
  act(() =>
    form.current!.setFields(
      ['a', 'b', 'slow'].map((name) => ({ name, touched: true })),
    ),
  );
  await act(async () => form.current!.setFieldValue('primary', 1));
  expect(screen.getAllByText('Required')).toHaveLength(2);
  expect(form.current!.isFieldValidating('slow')).toBe(true);
  expect(finishes).toHaveBeenCalledTimes(1);
  await act(async () => finishSlow());
  expect(finishes).toHaveBeenCalledTimes(2);
  expect(form.current!.isFieldValidating('slow')).toBe(false);
});

test('controlled snapshots preserve sparse slots, key order and opaque object identity', () => {
  const form = createRef<FormInstance>();
  const watch = rstest.fn(() => null);
  const item = <Form.Item name="data">{watch}</Form.Item>;
  const draw = (value: unknown) => (
    <Form ref={form} fields={[{ name: 'data', value }]}>
      {item}
    </Form>
  );
  const map = new Map([['id', 1]]);
  const sparse = new Array<Map<string, number>>(2);
  sparse[1] = map;
  const view = render(draw({ rows: sparse, label: 'x' }));
  watch.mockClear();
  view.rerender(draw({ rows: sparse.slice(), label: 'x' }));
  expect(watch).not.toHaveBeenCalled();
  view.rerender(draw({ rows: [undefined, map], label: 'x' }));
  expect(Object.hasOwn(form.current!.getFieldValue('data').rows, 0)).toBe(true);
  view.rerender(draw({ label: 'x', rows: [undefined, map] }));
  expect(Object.keys(form.current!.getFieldValue('data'))).toEqual([
    'label',
    'rows',
  ]);
  const replacement = new Map([['id', 2]]);
  view.rerender(draw({ label: 'x', rows: [undefined, replacement] }));
  expect(form.current!.getFieldValue('data').rows[1]).toBe(replacement);
});
