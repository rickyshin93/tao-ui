import { expect, rstest, test } from '@rstest/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { Form, type FormInstance } from '../../src/components/form';

test('rule messages render their JSX, while public error and warning arrays contain readable text', async () => {
  const form = createRef<FormInstance>();
  render(
    <Form ref={form}>
      <Form.Item
        name="user"
        rules={[
          {
            required: true,
            message: (
              <strong>
                Enter <em>username</em>
              </strong>
            ),
          },
        ]}
      >
        <input />
      </Form.Item>
      <Form.Item label="Profile">
        <Form.Item
          name="city"
          noStyle
          rules={[{ required: true, message: <b>Choose a city</b> }]}
        >
          <input />
        </Form.Item>
      </Form.Item>
      <Form.Item
        name="email"
        rules={[
          {
            warningOnly: true,
            required: true,
            message: <i>Email recommended</i>,
          },
        ]}
      >
        <input />
      </Form.Item>
    </Form>,
  );
  await act(async () => {
    await expect(form.current!.validateFields()).rejects.toMatchObject({
      errorFields: [
        { errors: ['Enter username'] },
        { errors: ['Choose a city'] },
      ],
    });
  });
  expect(screen.getByText('username').tagName).toBe('EM');
  expect(screen.getByText('Choose a city').tagName).toBe('B');
  expect(screen.getByText('Email recommended').tagName).toBe('I');
  expect(form.current!.getFieldError('user')).toEqual(['Enter username']);
  expect(form.current!.getFieldWarning('email')).toEqual(['Email recommended']);
  act(() =>
    form.current!.setFields([{ name: 'user', errors: ['Server rejected'] }]),
  );
  expect(screen.getByText('Server rejected')).toBeVisible();
  expect(screen.queryByText('username')).toBeNull();
});

test('editing error snapshots cannot rename a registered field or remove its validation message', async () => {
  const form = createRef<FormInstance>();
  render(
    <Form ref={form}>
      <Form.Item name="code" rules={[{ required: true, message: 'Required' }]}>
        <input />
      </Form.Item>
    </Form>,
  );
  await act(async () => {
    await form.current!.validateFields().catch(({ errorFields }) => {
      errorFields[0].errors.length = 0;
      errorFields[0].name[0] = 'changed';
    });
  });
  expect(form.current!.getFieldError('code')).toEqual(['Required']);
  form.current!.getFieldsError()[0]!.name[0] = 'other';
  expect(form.current!.getFieldsError()[0]!.name).toEqual(['code']);
});

test('parallel validation reports the first failure without waiting for pending rules', async () => {
  const form = createRef<FormInstance>();
  let finish!: (error: Error) => void;
  const slow = new Promise<void>((_, reject) => {
    finish = reject;
  });
  const fail = rstest.fn();
  render(
    <Form ref={form} onFinishFailed={fail}>
      <Form.Item
        name="sku"
        validateFirst="parallel"
        rules={[
          { validator: () => slow },
          {
            validator: async () => {
              throw new Error('Invalid format');
            },
          },
        ]}
      >
        <input />
      </Form.Item>
    </Form>,
  );
  await act(async () => form.current!.submit());
  expect(fail).toHaveBeenCalledTimes(1);
  expect(form.current!.isFieldValidating('sku')).toBe(false);
  await act(async () => finish(new Error('Late rejection')));
  expect(form.current!.getFieldError('sku')).toEqual(['Invalid format']);
  expect(fail).toHaveBeenCalledTimes(1);
});

test('parallel warnings keep declaration order and do not block a successful submission', async () => {
  const form = createRef<FormInstance>();
  const finish = rstest.fn();
  let reject!: (reason: Error) => void;
  const pending = new Promise<void>((_, fail) => {
    reject = fail;
  });
  render(
    <Form ref={form} onFinish={finish} initialValues={{ name: 'Ada' }}>
      <Form.Item
        name="name"
        validateFirst="parallel"
        rules={[
          { warningOnly: true, validator: () => pending },
          { warningOnly: true, min: 5, message: 'Short' },
          { required: true },
        ]}
      >
        <input />
      </Form.Item>
    </Form>,
  );
  await act(async () => form.current!.submit());
  expect(finish).not.toHaveBeenCalled();
  await act(async () => reject(new Error('Unverified')));
  expect(finish).toHaveBeenCalledExactlyOnceWith({ name: 'Ada' });
  expect(form.current!.getFieldWarning('name')).toEqual([
    'Unverified',
    'Short',
  ]);
});

test('a transform exception is a field failure and does not leave the field validating', async () => {
  const form = createRef<FormInstance>();
  render(
    <Form ref={form}>
      <Form.Item
        name="json"
        rules={[
          {
            transform: () => {
              throw new Error('Invalid JSON');
            },
          },
        ]}
      >
        <input />
      </Form.Item>
    </Form>,
  );
  await act(async () => {
    await expect(form.current!.validateFields()).rejects.toMatchObject({
      errorFields: [{ name: ['json'], errors: ['Invalid JSON'] }],
    });
  });
  expect(form.current!.isFieldValidating('json')).toBe(false);
});

test('a callback validator returning a rejected promise without an error message still fails', async () => {
  const form = createRef<FormInstance>();
  render(
    <Form ref={form}>
      <Form.Item
        name="code"
        rules={[
          {
            validator: async (_rule, _value, _done) => {
              throw new Error();
            },
            message: 'Try again',
          },
        ]}
      >
        <input />
      </Form.Item>
    </Form>,
  );
  await act(async () => {
    await expect(form.current!.validateFields()).rejects.toMatchObject({
      errorFields: [{ errors: ['Try again'] }],
    });
  });
});

test('numeric rules reject infinite values and character limits count supplementary characters once', async () => {
  const form = createRef<FormInstance>();
  render(
    <Form ref={form} initialValues={{ a: Infinity, b: -Infinity }}>
      <Form.Item name="a" rules={[{ type: 'number' }]}>
        <input type="hidden" />
      </Form.Item>
      <Form.Item name="b" rules={[{ type: 'float' }]}>
        <input type="hidden" />
      </Form.Item>
      <Form.Item name="symbol" rules={[{ len: 1 }]}>
        <input />
      </Form.Item>
    </Form>,
  );
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '𠮷' } });
  await act(async () => {
    await expect(form.current!.validateFields()).rejects.toMatchObject({
      errorFields: [{ name: ['a'] }, { name: ['b'] }],
    });
  });
});
