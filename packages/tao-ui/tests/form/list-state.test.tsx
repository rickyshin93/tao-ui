import { expect, rstest, test } from '@rstest/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef, useState } from 'react';
import type { FieldData } from '../../src/components/form/form-types';
import { Form, type FormInstance } from '../../src/components/form';

test.each(['Move', 'Insert', 'Remove'])(
  '%s carries nested row identity with the parent',
  (action) => {
    render(
      <Form initialValues={{ groups: [{ items: ['A'] }, { items: ['B'] }] }}>
        <Form.List name="groups">
          {(groups, { move, add, remove }) => (
            <>
              <button type="button" onClick={() => move(1, 0)}>
                Move
              </button>
              <button type="button" onClick={() => add({ items: ['C'] }, 0)}>
                Insert
              </button>
              <button type="button" onClick={() => remove(0)}>
                Remove
              </button>
              {groups.map((group) => (
                <Form.List key={group.key} name={[group.name, 'items']}>
                  {(items, ops) => (
                    <>
                      <button type="button" onClick={() => ops.add('first', 0)}>
                        Prepend
                      </button>
                      {items.map((item) => (
                        <input
                          key={item.key}
                          aria-label={`${group.name}-${item.name}`}
                        />
                      ))}
                    </>
                  )}
                </Form.List>
              ))}
            </>
          )}
        </Form.List>
      </Form>,
    );
    fireEvent.click(screen.getAllByText('Prepend')[1]);
    const edited = screen.getByLabelText('1-0');
    fireEvent.change(edited, { target: { value: 'draft' } });
    fireEvent.click(screen.getByText(action));
    expect(screen.getByLabelText(action === 'Insert' ? '2-0' : '0-0')).toBe(
      edited,
    );
  },
);

test('moving rows reruns order-sensitive list validation', async () => {
  render(
    <Form initialValues={{ items: ['a', 'b'] }}>
      <Form.List
        name="items"
        rules={[
          {
            validator: async (_, value) => {
              if (Array.isArray(value) && value[0] !== 'a')
                throw new Error('A must be first');
            },
          },
        ]}
      >
        {(_, { move }, meta) => (
          <>
            <button type="button" onClick={() => move(0, 1)}>
              Swap
            </button>
            {meta.errors.join()}
          </>
        )}
      </Form.List>
    </Form>,
  );
  const swap = () =>
    act(async () => {
      fireEvent.click(screen.getByText('Swap'));
    });
  await swap();
  expect(screen.queryByText('A must be first')).toBeInTheDocument();
  await swap();
  expect(screen.queryByText('A must be first')).toBeNull();
});

test.each(['triggers', 'dependencies'])(
  'list edits respect form %s',
  async (check) => {
    const form = createRef<FormInstance>();
    const validateList = rstest.fn(async () => {});
    const validateOther = rstest.fn(async () => {});
    render(
      <Form ref={form} validateTrigger={false}>
        <Form.List name="rows" rules={[{ validator: validateList }]}>
          {(_, { add }) => (
            <button type="button" onClick={() => add('row')}>
              Add
            </button>
          )}
        </Form.List>
        <Form.Item
          name="total"
          dependencies={['rows']}
          rules={[{ validator: validateOther }]}
        >
          <input />
        </Form.Item>
      </Form>,
    );
    await act(async () => {
      await form.current!.validateFields();
    });
    expect(validateList).toHaveBeenCalledTimes(1);
    expect(validateOther).toHaveBeenCalledTimes(1);
    await act(async () => {
      fireEvent.click(screen.getByText('Add'));
    });
    if (check === 'dependencies')
      expect(validateOther).toHaveBeenCalledTimes(2);
    else expect(validateList).toHaveBeenCalledTimes(1);
  },
);

test('a pending row validation follows its data when the parent list moves', async () => {
  const form = createRef<FormInstance>();
  let reject!: (error: Error) => void;
  const pending = new Promise<void>((_, fail) => {
    reject = fail;
  });
  render(
    <Form ref={form} initialValues={{ rows: ['a', 'b'] }}>
      <Form.List name="rows">
        {(rows, { move }) => (
          <>
            <button type="button" onClick={() => move(0, 1)}>
              Swap
            </button>
            {rows.map(({ key, name }) => (
              <Form.Item
                key={key}
                name={name}
                rules={[{ validator: () => pending }]}
              >
                <input />
              </Form.Item>
            ))}
          </>
        )}
      </Form.List>
    </Form>,
  );
  fireEvent.change(screen.getAllByRole('textbox')[0], {
    target: { value: 'changed' },
  });
  expect(form.current!.isFieldValidating(['rows', 0])).toBe(true);
  fireEvent.click(screen.getByText('Swap'));
  await act(async () => reject(new Error('Invalid row')));
  expect(form.current!.isFieldsValidating()).toBe(false);
  expect(form.current!.getFieldError(['rows', 0])).toEqual([]);
  expect(screen.getAllByRole('textbox')[1]).toHaveAttribute(
    'aria-invalid',
    'true',
  );
});

test.each(['Add', 'Remove', 'Swap'])(
  '%s marks a list dirty and notifies its form and provider',
  async (action) => {
    const ref = createRef<FormInstance>();
    const fields = rstest.fn();
    const provider = rstest.fn();
    const validate = rstest.fn(async () => {});
    render(
      <Form.Provider onFormChange={provider}>
        <Form
          name="editor"
          ref={ref}
          initialValues={{ rows: ['a', 'b'] }}
          onFieldsChange={fields}
        >
          <Form.List
            name="rows"
            validateTrigger={false}
            rules={[{ validator: validate }]}
          >
            {(_, { add, remove, move }) => (
              <>
                <button type="button" onClick={() => add('c')}>
                  Add
                </button>
                <button type="button" onClick={() => remove(0)}>
                  Remove
                </button>
                <button type="button" onClick={() => move(1, 0)}>
                  Swap
                </button>
              </>
            )}
          </Form.List>
        </Form>
      </Form.Provider>,
    );
    fireEvent.click(screen.getByText(action));
    const value = ref.current!.getFieldValue('rows');
    expect(fields.mock.calls[0]?.[0]).toMatchObject([
      { name: ['rows'], value, touched: true },
    ]);
    expect(provider.mock.calls[0]?.[1]).toMatchObject({
      changedFields: [{ name: ['rows'], value }],
    });
    expect(ref.current!.isFieldsTouched()).toBe(true);
    expect(validate).not.toHaveBeenCalled();
    await act(async () => {
      await ref.current!.validateFields({ dirty: true });
    });
    expect(validate).toHaveBeenCalledTimes(1);
  },
);

test('non-integer list operations cannot move data away from its row errors', () => {
  const ref = createRef<FormInstance>();
  const changed = rstest.fn();
  render(
    <Form
      ref={ref}
      initialValues={{ rows: ['a', 'b'] }}
      onValuesChange={changed}
    >
      <Form.List name="rows">
        {(_, { add, move, remove }) => (
          <>
            <button type="button" onClick={() => move(NaN, 1)}>
              Move
            </button>
            <button type="button" onClick={() => remove(0.5)}>
              Remove
            </button>
            <button type="button" onClick={() => add('c', 0.5)}>
              Add
            </button>
          </>
        )}
      </Form.List>
    </Form>,
  );
  act(() => ref.current!.setFields([{ name: ['rows', 0], errors: ['A'] }]));
  fireEvent.click(screen.getByText('Move'));
  fireEvent.click(screen.getByText('Remove'));
  expect(changed).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Add'));
  expect(ref.current!.getFieldValue('rows')).toEqual(['a', 'b', 'c']);
  expect(ref.current!.getFieldError(['rows', 0])).toEqual(['A']);
});

test('list edits invalidate pending submit-only validation for the old array', async () => {
  const ref = createRef<FormInstance>();
  let reject!: (error: Error) => void;
  const pending = new Promise<void>((_, fail) => {
    reject = fail;
  });
  render(
    <Form ref={ref} initialValues={{ rows: ['a'] }}>
      <Form.List
        name="rows"
        validateTrigger={false}
        rules={[{ validator: () => pending }]}
      >
        {(_, { add }) => (
          <button type="button" onClick={() => add('b')}>
            Add
          </button>
        )}
      </Form.List>
    </Form>,
  );
  act(() => ref.current!.submit());
  fireEvent.click(screen.getByText('Add'));
  await act(async () => reject(new Error('Old array')));
  expect(ref.current!.getFieldError('rows')).toEqual([]);
  expect(ref.current!.isFieldValidating('rows')).toBe(false);
});

test('a bound list keeps the full row and an appended row in both callback snapshots and submission', async () => {
  const change = rstest.fn();
  const finish = rstest.fn();
  const first = { id: 10, label: 'First' };
  const second = { id: 20, label: 'Second' };
  const ref = createRef<FormInstance>();
  render(
    <Form
      ref={ref}
      initialValues={{ rows: [first] }}
      onValuesChange={change}
      onFinish={finish}
    >
      <Form.List name="rows">
        {(rows, { add }) => (
          <>
            {rows.map(({ key, name }) => (
              <Form.Item key={key} name={[name, 'label']}>
                <input />
              </Form.Item>
            ))}
            <button type="button" onClick={() => add(second)}>
              Add
            </button>
          </>
        )}
      </Form.List>
    </Form>,
  );
  fireEvent.click(screen.getByText('Add'));
  const expected = { rows: [first, second] };
  expect(change).toHaveBeenCalledWith(expected, expected);
  change.mock.calls[0][1].rows[0].id = 999;
  await act(async () => ref.current!.submit());
  expect(finish).toHaveBeenCalledWith(expected);
});

test('list projections respect field filters with or without an explicit name list', () => {
  const ref = createRef<FormInstance>();
  render(
    <Form ref={ref} initialValues={{ rows: ['a'] }}>
      <Form.List name="rows">{() => null}</Form.List>
    </Form>,
  );
  expect(ref.current!.getFieldsValue({ filter: () => false })).toEqual({});
  expect(ref.current!.getFieldsValue(['rows'], () => false)).toEqual({});
  expect(ref.current!.getFieldsValue(true, () => true)).toEqual({
    rows: ['a'],
  });
});

test('controlled field snapshots must not recreate deleted rows when echoed back', async () => {
  const ref = createRef<FormInstance>();
  const changes = rstest.fn();
  function Editor() {
    const [fields, setFields] = useState<FieldData[]>([]);
    return (
      <Form
        ref={ref}
        initialValues={{ rows: ['a', 'b'] }}
        fields={fields}
        onFieldsChange={(_, all) => {
          changes(all);
          setFields(all);
        }}
      >
        <Form.List name="rows">
          {(rows, { remove }) => (
            <>
              {rows.map(({ name, key }) => (
                <Form.Item key={key} name={name}>
                  <input />
                </Form.Item>
              ))}
              <button type="button" onClick={() => remove(0)}>
                Remove
              </button>
            </>
          )}
        </Form.List>
      </Form>
    );
  }
  render(<Editor />);
  await act(async () => {
    fireEvent.click(screen.getByText('Remove'));
  });
  expect(changes).toHaveBeenCalledTimes(1);
  expect(ref.current!.getFieldValue('rows')).toEqual(['b']);
  expect(screen.getAllByRole('textbox')).toHaveLength(1);
  expect(changes.mock.calls[0][0]).not.toContainEqual(
    expect.objectContaining({ name: ['rows', 1] }),
  );
});

test('removing a parent row cannot leave a phantom nested list in onValuesChange', () => {
  const change = rstest.fn();
  render(
    <Form
      initialValues={{ groups: [{ items: ['a'] }, { items: ['b'] }] }}
      onValuesChange={change}
    >
      <Form.List name="groups">
        {(groups, { remove }) => (
          <>
            {groups.map(({ name, key }) => (
              <Form.List key={key} name={[name, 'items']}>
                {() => null}
              </Form.List>
            ))}
            <button type="button" onClick={() => remove(0)}>
              Remove
            </button>
          </>
        )}
      </Form.List>
    </Form>,
  );
  fireEvent.click(screen.getByText('Remove'));
  const expected = { groups: [{ items: ['b'] }] };
  expect(change).toHaveBeenCalledWith(expected, expected);
});
