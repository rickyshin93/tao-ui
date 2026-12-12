import { expect, rstest, test } from '@rstest/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { Form, type FormInstance } from '../../src/components/form';
import { Select } from '../../src/components/select/select';

test('a changed selector reads the new field without waiting for a store write', () => {
  const ref = createRef<FormInstance>();
  function Current({ field }: { field: string }) {
    const result = Form.useWatch(
      (values: Record<string, string>) => values[field],
    );
    return <output>{result}</output>;
  }
  const tree = (field: string) => (
    <Form ref={ref} initialValues={{ first: 'Ada', last: 'Lovelace' }}>
      <Current field={field} />
    </Form>
  );
  const view = render(tree('first'));
  expect(screen.getByRole('status')).toHaveTextContent('Ada');
  view.rerender(tree('last'));
  expect(screen.getByRole('status')).toHaveTextContent('Lovelace');
  act(() => ref.current!.setFieldValue('last', 'Byron'));
  expect(screen.getByRole('status')).toHaveTextContent('Byron');
});

test('useWatch distinguishes missing slots from present values and tracks replacements of opaque values', () => {
  const form = createRef<FormInstance>();
  function Watched() {
    const rows = Form.useWatch<Map<string, string>[]>('rows');
    return <output>{rows[0]?.get('label') ?? 'Empty'}</output>;
  }
  render(
    <Form ref={form} initialValues={{ rows: new Array(1) }}>
      <Watched />
    </Form>,
  );
  expect(screen.getByRole('status')).toHaveTextContent('Empty');
  for (const label of ['First', 'Second']) {
    act(() =>
      form.current!.setFieldValue('rows', [new Map([['label', label]])]),
    );
    expect(screen.getByRole('status')).toHaveTextContent(label);
  }
});

test('a newly chosen file notifies both the subscriber and the change callback', () => {
  const onValuesChange = rstest.fn();
  const first = new File(['first'], 'one.txt');
  const second = new File(['second'], 'two.txt');
  function Picker({ onChange }: { onChange?: (file: File) => void }) {
    return (
      <button type="button" onClick={() => onChange?.(second)}>
        Replace
      </button>
    );
  }
  function Filename() {
    const file = Form.useWatch<File>('file');
    return <output>{file.name}</output>;
  }
  render(
    <Form onValuesChange={onValuesChange} initialValues={{ file: first }}>
      <Form.Item name="file">
        <Picker />
      </Form.Item>
      <Filename />
    </Form>,
  );
  fireEvent.click(screen.getByText('Replace'));
  expect(screen.getByRole('status')).toHaveTextContent('two.txt');
  expect(onValuesChange).toHaveBeenCalledTimes(1);
});

test('a required multi-select cannot submit an empty selection', async () => {
  const form = createRef<FormInstance>();
  const finish = rstest.fn();
  render(
    <Form
      ref={form}
      onFinish={finish}
      initialValues={{ items: [], count: 0, enabled: false }}
    >
      <Form.Item
        name="items"
        rules={[{ required: true, message: 'Select one' }]}
      >
        <Select mode="multiple" options={[]} mobile={false} />
      </Form.Item>
      <Form.Item name="count" rules={[{ required: true }]}>
        {() => null}
      </Form.Item>
      <Form.Item name="enabled" rules={[{ required: true }]}>
        {() => null}
      </Form.Item>
    </Form>,
  );
  await act(async () => form.current!.submit());
  expect(finish).not.toHaveBeenCalled();
  expect(screen.getByText('Select one')).toBeInTheDocument();
  act(() => form.current!.setFieldValue('items', ['a']));
  await act(async () => form.current!.submit());
  expect(finish).toHaveBeenCalledWith({
    items: ['a'],
    count: 0,
    enabled: false,
  });
});
