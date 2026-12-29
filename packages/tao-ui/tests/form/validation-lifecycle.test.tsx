import { expect, rstest, test } from '@rstest/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { Form, type FormInstance } from '../../src/components/form';

test.each([true, false])(
  'an unrelated blur preserves change validation (pending=%s)',
  async (pending) => {
    const form = createRef<FormInstance>();
    let reject!: (reason: Error) => void;
    const check = new Promise<void>((_, fail) => {
      reject = fail;
    });
    render(
      <Form ref={form}>
        <Form.Item
          name="code"
          validateTrigger={['onChange', 'onBlur']}
          rules={[{ validateTrigger: 'onChange', validator: () => check }]}
        >
          <input />
        </Form.Item>
      </Form>,
    );
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'taken' } });
    if (pending) fireEvent.blur(input);
    await act(async () => reject(new Error('Already taken')));
    if (!pending) fireEvent.blur(input);
    expect(form.current!.getFieldError('code')).toEqual(['Already taken']);
    expect(screen.getByText('Already taken')).toBeVisible();
  },
);

test('editing a field without rules clears server feedback for its previous value', () => {
  const form = createRef<FormInstance>();
  render(
    <Form ref={form} initialValues={{ code: 'old' }}>
      <Form.Item name="code">
        <input />
      </Form.Item>
    </Form>,
  );
  act(() =>
    form.current!.setFields([{ name: 'code', errors: ['Already taken'] }]),
  );
  expect(screen.getByText('Already taken')).toBeVisible();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'new' } });
  expect(form.current!.getFieldError('code')).toEqual([]);
  expect(screen.queryByText('Already taken')).toBeNull();
});

test('rejected schema validation reports the field and retires the pending state', async () => {
  const form = createRef<FormInstance>();
  render(
    <Form ref={form}>
      <Form.Item
        name="code"
        schema={{
          '~standard': {
            version: 1,
            vendor: 'test',
            validate: async () => {
              throw new Error('Lookup failed');
            },
          },
        }}
      >
        <input />
      </Form.Item>
    </Form>,
  );
  await act(async () => {
    const error = await form.current!.validateFields().catch((error) => error);
    expect(error).toMatchObject({
      errorFields: [{ name: ['code'], errors: ['Lookup failed'] }],
      outOfDate: false,
    });
  });
  expect(form.current!.isFieldValidating('code')).toBe(false);
  expect(screen.getByText('Lookup failed')).toBeVisible();
});

test('validation can reuse a frozen regular expression without changing its cursor', async () => {
  const pattern = /abc/gy;
  pattern.lastIndex = 2;
  Object.freeze(pattern);
  const form = createRef<FormInstance>();
  render(
    <Form ref={form} initialValues={{ code: 'abc' }}>
      <Form.Item name="code" rules={[{ pattern }]}>
        <input />
      </Form.Item>
    </Form>,
  );
  await act(async () => {
    await form.current!.validateFields();
    await form.current!.validateFields();
  });
  expect(pattern.lastIndex).toBe(2);
});

function pendingField() {
  const form = createRef<FormInstance>();
  const finish = rstest.fn();
  const fail = rstest.fn();
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const pending = new Promise<void>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  render(
    <Form
      ref={form}
      initialValues={{ profile: { name: 'old' }, other: 1 }}
      onFinish={finish}
      onFinishFailed={fail}
    >
      <Form.Item
        name={['profile', 'name']}
        validateTrigger="onBlur"
        rules={[{ validator: () => pending }]}
      >
        <input />
      </Form.Item>
      <Form.Item name="other">
        <input type="hidden" />
      </Form.Item>
    </Form>,
  );
  return { form: form.current!, resolve, reject, finish, fail };
}

const name = ['profile', 'name'];

test('editing a blur-validated value retires the pending indicator', async () => {
  const { form, reject } = pendingField();
  const input = screen.getByRole('textbox');
  fireEvent.blur(input);
  expect(form.isFieldValidating(name)).toBe(true);
  fireEvent.change(input, { target: { value: 'new' } });
  await act(async () => reject(new Error('old error')));
  expect(form.getFieldError(name)).toEqual([]);
  expect(form.isFieldValidating(name)).toBe(false);
});

test.each(['field', 'branch', 'merge'])(
  'a programmatic %s replacement discards the previous async result',
  async (method) => {
    const { form, reject } = pendingField();
    fireEvent.blur(screen.getByRole('textbox'));
    act(() => {
      if (method === 'field') form.setFieldValue(name, 'new');
      if (method === 'branch') form.setFieldValue('profile', { name: 'new' });
      if (method === 'merge') form.setFieldsValue({ profile: { name: 'new' } });
    });
    await act(async () => reject(new Error('old error')));
    expect(form.getFieldError(name)).toEqual([]);
    expect(form.isFieldValidating(name)).toBe(false);
    expect(screen.queryByText('old error')).toBeNull();
  },
);

test('same-value writes retain validation and changes clear only related feedback', async () => {
  const { form, reject } = pendingField();
  fireEvent.blur(screen.getByRole('textbox'));
  act(() => form.setFieldsValue({ profile: { name: 'old' } }));
  await act(async () => reject(new Error('old error')));
  expect(form.getFieldError(name)).toEqual(['old error']);
  act(() => {
    form.setFields([
      { name, warnings: ['warning'], touched: true },
      { name: 'other', errors: ['unrelated'] },
    ]);
    form.setFieldValue(name, 'new');
  });
  expect(form.getFieldWarning(name)).toEqual([]);
  expect(form.getFieldError(name)).toEqual([]);
  expect(form.isFieldTouched(name)).toBe(true);
  expect(form.getFieldError('other')).toEqual(['unrelated']);
});

test('resetting a branch clears its descendant feedback and touched state', () => {
  const { form } = pendingField();
  act(() => {
    form.setFields([
      { name, value: 'changed', errors: ['old error'], touched: true },
      { name: 'other', errors: ['unrelated'] },
    ]);
    form.resetFields(['profile']);
  });
  expect(form.getFieldValue(name)).toBe('old');
  expect(form.getFieldError(name)).toEqual([]);
  expect(form.isFieldTouched(name)).toBe(false);
  expect(form.getFieldError('other')).toEqual(['unrelated']);
});

test('submit never publishes a value that changed while validation was pending', async () => {
  const { form, finish, fail, resolve } = pendingField();
  act(() => form.submit());
  fireEvent.change(screen.getByRole('textbox'), {
    target: { value: 'unvalidated' },
  });
  await act(async () => resolve());
  expect(finish).not.toHaveBeenCalled();
  expect(fail).toHaveBeenCalledWith(
    expect.objectContaining({ outOfDate: true }),
  );
  await act(async () => form.submit());
  expect(finish).toHaveBeenCalledWith({
    profile: { name: 'unvalidated' },
    other: 1,
  });
});

test.each([true, false])(
  'scoped validation only becomes outdated for changes in scope (validateOnly=%s)',
  async (validateOnly) => {
    const { form, resolve } = pendingField();
    await act(async () => {
      const stale = form
        .validateFields([name], { validateOnly })
        .catch((error) => error);
      form.setFieldValue(name, 'new');
      const current = form.validateFields([name], { validateOnly });
      form.setFieldValue('other', 2);
      resolve();
      expect(await stale).toMatchObject({ outOfDate: true });
      expect(await current).toEqual({ profile: { name: 'new' } });
    });
  },
);

test('validateFields accepts validateOnly after an omitted name list', async () => {
  const { form, reject } = pendingField();
  await act(async () => {
    const result = form
      .validateFields(undefined, { validateOnly: true })
      .catch((error) => error);
    reject(new Error('Preview'));
    expect(await result).toMatchObject({
      errorFields: [{ name, errors: ['Preview'] }],
    });
  });
  expect(form.getFieldError(name)).toEqual([]);
  expect(screen.queryByText('Preview')).toBeNull();
});

test('partial reset restores nested field initial values without changing sibling branches', () => {
  const form = createRef<FormInstance>();
  render(
    <Form ref={form}>
      <Form.Item name={name} initialValue="First">
        <input />
      </Form.Item>
      <Form.Item name="other" initialValue="Untouched">
        <input />
      </Form.Item>
    </Form>,
  );
  act(() => {
    form.current!.setFieldsValue({ profile: { name: 'new' }, other: 'edited' });
    form.current!.resetFields(['profile']);
  });
  expect(form.current!.getFieldsValue()).toEqual({
    profile: { name: 'First' },
    other: 'edited',
  });
});
