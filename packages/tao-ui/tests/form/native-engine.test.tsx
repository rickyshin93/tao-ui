import { expect, rstest, test } from '@rstest/core';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { StrictMode, useState } from 'react';
import { Form, type StandardSchemaV1 } from '../../src/components/form';
import { Input } from '../../src/components/input/input';

test('Form.List supports insert at index, batch remove, move, and list-level rules', async () => {
  const onFinish = rstest.fn();
  function Demo() {
    const [form] = Form.useForm();
    return (
      <Form
        form={form}
        initialValues={{ items: ['a', 'b', 'c'] }}
        onFinish={onFinish}
      >
        <Form.List
          name="items"
          rules={[
            {
              validator: async (_rule, value) => {
                if (!Array.isArray(value) || value.length < 2) {
                  throw new Error('At least 2 items');
                }
              },
            },
          ]}
        >
          {(fields, { add, remove, move }, meta) => (
            <>
              {fields.map((field) => (
                <Form.Item
                  key={field.key}
                  name={field.name}
                  rules={[{ required: true, message: `Row ${field.name} req` }]}
                >
                  <Input aria-label={`Item ${field.name}`} />
                </Form.Item>
              ))}
              <div data-testid="list-errors">{meta.errors.join(',')}</div>
              <button type="button" onClick={() => add('x', 1)}>
                Insert
              </button>
              <button type="button" onClick={() => move(0, 2)}>
                Move
              </button>
              <button type="button" onClick={() => remove([0, 2])}>
                BatchRemove
              </button>
              <button type="submit">Submit</button>
            </>
          )}
        </Form.List>
      </Form>
    );
  }

  render(<Demo />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Insert' }));
  expect(
    screen.getAllByRole('textbox').map((el) => (el as HTMLInputElement).value),
  ).toEqual(['a', 'x', 'b', 'c']);

  await user.click(screen.getByRole('button', { name: 'Move' }));
  expect(
    screen.getAllByRole('textbox').map((el) => (el as HTMLInputElement).value),
  ).toEqual(['x', 'b', 'a', 'c']);

  await user.click(screen.getByRole('button', { name: 'BatchRemove' }));
  expect(
    screen.getAllByRole('textbox').map((el) => (el as HTMLInputElement).value),
  ).toEqual(['b', 'c']);

  await user.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() =>
    expect(onFinish).toHaveBeenCalledWith({ items: ['b', 'c'] }),
  );

  // Remove remaining to trigger list-level validator.
  await user.click(screen.getByRole('button', { name: 'BatchRemove' }));
  await waitFor(() =>
    expect(screen.getByTestId('list-errors')).toHaveTextContent(
      'At least 2 items',
    ),
  );
});

test('Form.List move preserves and relocates per-row validation errors', async () => {
  function Demo() {
    return (
      <Form initialValues={{ rows: ['', 'ok'] }}>
        <Form.List name="rows">
          {(fields, { move }) => (
            <>
              {fields.map((field) => (
                <Form.Item
                  key={field.key}
                  name={field.name}
                  rules={[{ required: true, message: 'Row required' }]}
                >
                  <Input aria-label={`Row ${field.name}`} />
                </Form.Item>
              ))}
              <button type="button" onClick={() => move(0, 1)}>
                Swap
              </button>
              <button type="submit">Submit</button>
            </>
          )}
        </Form.List>
      </Form>
    );
  }
  render(<Demo />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() =>
    expect(screen.getByRole('textbox', { name: 'Row 0' })).toHaveAttribute(
      'aria-invalid',
      'true',
    ),
  );
  expect(screen.getByRole('textbox', { name: 'Row 1' })).not.toHaveAttribute(
    'aria-invalid',
    'true',
  );

  await user.click(screen.getByRole('button', { name: 'Swap' }));
  expect(screen.getByRole('textbox', { name: 'Row 0' })).not.toHaveAttribute(
    'aria-invalid',
    'true',
  );
  expect(screen.getByRole('textbox', { name: 'Row 1' })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
});

test('out-of-order async validators do not let stale rejections overwrite newer results', async () => {
  let rejectSlow!: (err: Error) => void;
  let resolveFast!: () => void;

  render(
    <Form>
      <Form.Item
        name="username"
        rules={[
          {
            validator: (_rule, value) => {
              if (value === 'slow') {
                return new Promise<void>((_, reject) => {
                  rejectSlow = reject;
                });
              }
              return new Promise<void>((resolve) => {
                resolveFast = resolve;
              });
            },
          },
        ]}
      >
        <Input aria-label="Username" />
      </Form.Item>
    </Form>,
  );

  const input = screen.getByRole('textbox', { name: 'Username' });
  fireEvent.change(input, { target: { value: 'slow' } });
  fireEvent.change(input, { target: { value: 'fast' } });

  await act(async () => {
    resolveFast();
  });
  await act(async () => {
    rejectSlow(new Error('Stale slow error'));
  });

  expect(screen.queryByText('Stale slow error')).not.toBeInTheDocument();
});

test('validateFirst, validateTrigger="onBlur", built-in rule types, and Standard Schema work', async () => {
  const emailSchema: StandardSchemaV1<string> = {
    '~standard': {
      version: 1,
      vendor: 'test',
      validate: (value) =>
        typeof value === 'string' && value.endsWith('@tao.dev')
          ? { value }
          : { issues: [{ message: 'Must be @tao.dev' }] },
    },
  };

  render(
    <Form>
      <Form.Item
        name="code"
        validateFirst
        validateTrigger="onBlur"
        rules={[
          { required: true, message: 'Code required' },
          { min: 4, message: 'Too short' },
        ]}
      >
        <Input aria-label="Code" />
      </Form.Item>
      <Form.Item name="site" rules={[{ type: 'url', message: 'Bad URL' }]}>
        <Input aria-label="Site" />
      </Form.Item>
      <Form.Item name="workEmail" schema={emailSchema}>
        <Input aria-label="Work email" />
      </Form.Item>
      <Form.Item
        name="tag"
        rules={[{ pattern: /^[a-z]+$/g, message: 'Lowercase only' }]}
      >
        <Input aria-label="Tag" />
      </Form.Item>
    </Form>,
  );

  const user = userEvent.setup();
  const code = screen.getByRole('textbox', { name: 'Code' });
  await user.type(code, 'a');
  // onChange should not trigger onBlur validation
  expect(screen.queryByText('Too short')).not.toBeInTheDocument();
  fireEvent.blur(code);
  expect(await screen.findByText('Too short')).toBeInTheDocument();

  const site = screen.getByRole('textbox', { name: 'Site' });
  await user.type(site, 'not-a-url');
  expect(await screen.findByText('Bad URL')).toBeInTheDocument();

  const workEmail = screen.getByRole('textbox', { name: 'Work email' });
  await user.type(workEmail, 'a@b.com');
  expect(await screen.findByText('Must be @tao.dev')).toBeInTheDocument();
  await user.clear(workEmail);
  await user.type(workEmail, 'a@tao.dev');
  await waitFor(() =>
    expect(screen.queryByText('Must be @tao.dev')).not.toBeInTheDocument(),
  );

  // Global regex /g should not flake across repeated validations
  const tag = screen.getByRole('textbox', { name: 'Tag' });
  await user.type(tag, 'abc');
  expect(screen.queryByText('Lowercase only')).not.toBeInTheDocument();
  await user.clear(tag);
  await user.type(tag, 'abc');
  expect(screen.queryByText('Lowercase only')).not.toBeInTheDocument();
});

test('preserve={false} drops unmounted value while preserving initial values under StrictMode', async () => {
  function Demo() {
    const [form] = Form.useForm();
    const [show, setShow] = useState(true);
    const values = Form.useWatch([], form);
    return (
      <StrictMode>
        <Form form={form} preserve={false} initialValues={{ secret: 'seed' }}>
          {show && (
            <Form.Item name="secret">
              <Input aria-label="Secret" />
            </Form.Item>
          )}
          <button type="button" onClick={() => setShow(false)}>
            Hide
          </button>
          <output data-testid="values">{JSON.stringify(values ?? {})}</output>
        </Form>
      </StrictMode>
    );
  }

  render(<Demo />);
  expect(screen.getByRole('textbox', { name: 'Secret' })).toHaveValue('seed');
  expect(screen.getByTestId('values')).toHaveTextContent('{"secret":"seed"}');
  fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
  await waitFor(() =>
    expect(screen.getByTestId('values')).toHaveTextContent('{}'),
  );
});

test('Form.Provider emits onFormChange and onFormFinish with registered forms', async () => {
  const onFormChange = rstest.fn();
  const onFormFinish = rstest.fn();

  render(
    <Form.Provider onFormChange={onFormChange} onFormFinish={onFormFinish}>
      <Form name="billing">
        <Form.Item name="plan">
          <Input aria-label="Plan" />
        </Form.Item>
        <button type="submit">Save</button>
      </Form>
    </Form.Provider>,
  );

  const user = userEvent.setup();
  await user.type(screen.getByRole('textbox', { name: 'Plan' }), 'pro');
  expect(onFormChange).toHaveBeenCalled();
  const lastChange = onFormChange.mock.calls.at(-1);
  expect(lastChange?.[0]).toBe('billing');
  expect(lastChange?.[1].forms.billing).toBeDefined();

  await user.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(onFormFinish).toHaveBeenCalledTimes(1));
  expect(onFormFinish.mock.calls[0][0]).toBe('billing');
  expect(onFormFinish.mock.calls[0][1].values).toEqual({ plan: 'pro' });
});

test('useWatch selector, shouldUpdate, and partial resetFields work together', async () => {
  function Summary() {
    const full = Form.useWatch((values: { first?: string; last?: string }) =>
      `${values.first ?? ''} ${values.last ?? ''}`.trim(),
    );
    return <output data-testid="full">{full}</output>;
  }

  function Demo() {
    const [form] = Form.useForm();
    return (
      <Form form={form} initialValues={{ first: 'Ada', last: 'Lovelace' }}>
        <Form.Item name="first">
          <Input aria-label="First" />
        </Form.Item>
        <Form.Item name="last">
          <Input aria-label="Last" />
        </Form.Item>
        <Form.Item shouldUpdate>
          {(_ctrl, _meta, f) => (
            <span data-testid="mirror">{String(f.getFieldValue('first'))}</span>
          )}
        </Form.Item>
        <Summary />
        <button type="button" onClick={() => form.resetFields(['first'])}>
          ResetFirst
        </button>
      </Form>
    );
  }

  render(<Demo />);
  const user = userEvent.setup();
  expect(screen.getByTestId('full')).toHaveTextContent('Ada Lovelace');
  await user.clear(screen.getByRole('textbox', { name: 'First' }));
  await user.type(screen.getByRole('textbox', { name: 'First' }), 'Grace');
  expect(screen.getByTestId('full')).toHaveTextContent('Grace Lovelace');
  expect(screen.getByTestId('mirror')).toHaveTextContent('Grace');

  await user.click(screen.getByRole('button', { name: 'ResetFirst' }));
  expect(screen.getByRole('textbox', { name: 'First' })).toHaveValue('Ada');
  expect(screen.getByRole('textbox', { name: 'Last' })).toHaveValue('Lovelace');
});
