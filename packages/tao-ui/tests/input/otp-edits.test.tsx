import { expect, rs, test } from '@rstest/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { Form, type FormInstance } from '../../src/components/form';
import { Input } from '../../src/components/input/input';
import { Select } from '../../src/components/select/select';

const cells = () => screen.getAllByRole<HTMLInputElement>('textbox');
const values = () => cells().map((cell) => cell.value);

test.each(['typing', 'paste'])(
  'OTP ignores rejected %s without deleting an existing digit',
  (method) => {
    const onInput = rs.fn();
    render(
      <Input.OTP
        defaultValue="12"
        length={2}
        formatter={(value) => value.replace(/\D/g, '')}
        onInput={onInput}
      />,
    );
    const first = cells()[0];
    if (method === 'typing')
      fireEvent.change(first, { target: { value: 'a' } });
    else fireEvent.paste(first, { clipboardData: { getData: () => 'a' } });
    expect(values()).toEqual(['1', '2']);
    expect(onInput).not.toHaveBeenCalled();
    fireEvent.keyDown(first, { key: 'Delete' });
    expect(values()).toEqual(['', '2']);
  },
);

test.each([false, true])(
  'native reset discards incomplete OTP edits (controlled=%s)',
  async (controlled) => {
    const onInput = rs.fn();
    const { container } = render(
      <form>
        <Input.OTP
          length={3}
          {...(controlled ? { value: '12' } : { defaultValue: '12' })}
          onInput={onInput}
        />
      </form>,
    );
    fireEvent.change(cells()[0], { target: { value: '9' } });
    expect(values()).toEqual(['9', '2', '']);
    await act(async () => container.querySelector('form')!.reset());
    expect(values()).toEqual(['1', '2', '']);
    expect(onInput).toHaveBeenCalledTimes(1);
  },
);

test('cancelling a native form reset preserves OTP edits', async () => {
  const { container } = render(
    <form onReset={(event) => event.preventDefault()}>
      <Input.OTP length={2} />
    </form>,
  );
  fireEvent.change(cells()[0], { target: { value: '9' } });
  await act(async () => container.querySelector('form')!.reset());
  expect(values()).toEqual(['9', '']);
});

test('form resets discard only the requested local drafts even with no committed value', () => {
  const form = createRef<FormInstance>();
  render(
    <Form ref={form}>
      <Form.Item name="code" noStyle>
        <Input.OTP length={2} />
      </Form.Item>
      <Form.Item name="choice">
        <Select showSearch mobile={false} options={[]} />
      </Form.Item>
    </Form>,
  );
  fireEvent.change(cells()[0], { target: { value: '9' } });
  fireEvent.change(screen.getByRole('combobox'), {
    target: { value: 'draft' },
  });
  expect(screen.getByRole('combobox')).toHaveValue('draft');
  act(() => form.current!.resetFields(['choice']));
  expect(screen.getByRole('combobox')).toHaveValue('');
  expect(values()).toEqual(['9', '']);
  act(() => form.current!.resetFields());
  expect(values()).toEqual(['', '']);
});
