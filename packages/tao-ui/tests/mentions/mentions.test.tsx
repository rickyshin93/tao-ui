import { expect, rstest, test } from '@rstest/core';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createRef, useState } from 'react';
import {
  Mentions,
  type MentionsRef,
} from '../../src/components/mentions/mentions';
import { TaoProvider, zhCN } from '../../src/provider/tao-provider';

const options = [
  { value: 'alice', label: 'Alice' },
  { value: 'bob', label: 'Bob' },
];
function search(text: string) {
  const input = screen.getByRole('textbox') as HTMLTextAreaElement;
  fireEvent.change(input, { target: { value: text } });
  input.setSelectionRange(text.length, text.length);
  fireEvent.keyUp(input, {
    key: text.at(-1),
    keyCode: text.charCodeAt(text.length - 1),
    which: text.charCodeAt(text.length - 1),
  });
  return input;
}

test('searches after a prefix and inserts the selected mention with a split', async () => {
  const onSearch = rstest.fn();
  const onSelect = rstest.fn();
  const onChange = rstest.fn();
  render(
    <Mentions
      options={options}
      onSearch={onSearch}
      onSelect={onSelect}
      onChange={onChange}
    />,
  );
  const input = search('Hi @ali');
  expect(onSearch).toHaveBeenCalledWith('ali', '@');
  expect(onSearch).toHaveBeenCalledOnce();
  fireEvent.click(await screen.findByText('Alice'));
  expect(input).toHaveValue('Hi @alice ');
  expect(onSelect.mock.calls[0]).toEqual([
    expect.objectContaining({ value: 'alice' }),
    '@',
  ]);
  expect(onChange.mock.calls.at(-1)?.[0]).toBe('Hi @alice ');
});

test('a read-only textarea cannot open or commit mentions from the keyboard', () => {
  const onChange = rstest.fn();
  render(
    <Mentions
      readOnly
      defaultValue="@a"
      options={options}
      onChange={onChange}
    />,
  );
  const input = screen.getByRole<HTMLTextAreaElement>('textbox');
  input.setSelectionRange(2, 2);
  fireEvent.keyUp(input, { key: 'End' });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onChange).not.toHaveBeenCalled();
  expect(input).toHaveValue('@a');
});

test.each([{ disabled: true }, { readOnly: true }, { value: 'reset' }])(
  'invalidates an open mention when the parent changes %o',
  async (next) => {
    const view = render(<Mentions options={options} />);
    search('@a');
    await screen.findByText('Alice');
    view.rerender(<Mentions options={options} {...next} />);
    expect(screen.queryByRole('menu')).toBeNull();
  },
);

test('choosing a suggestion in the middle of a sentence does not duplicate its separator', async () => {
  render(<Mentions options={options} defaultValue="Hi @al there" />);
  const input = screen.getByRole<HTMLTextAreaElement>('textbox');
  input.setSelectionRange(6, 6);
  fireEvent.keyUp(input, { key: 'ArrowLeft' });
  fireEvent.click(await screen.findByText('Alice'));
  expect(input).toHaveValue('Hi @alice there');
  await waitFor(() => expect(input.selectionStart).toBe(10));
});

test('the mention menu uses the requested placement in the custom popup host', async () => {
  const host = createRef<HTMLDivElement>();
  render(
    <div ref={host}>
      <Mentions
        options={options}
        placement="top"
        getPopupContainer={() => host.current!}
      />
    </div>,
  );
  search('@');
  await screen.findByRole('menu');
  expect(
    host.current!.querySelector('[data-tao-mentions-popup]'),
  ).toHaveAttribute('data-side', 'top');
});

test('multi-character separators work in both the editor and getMentions', async () => {
  render(<Mentions options={options} split="::" />);
  const input = search('@alice::@b');
  fireEvent.click(await screen.findByText('Bob'));
  expect(input).toHaveValue('@alice::@bob::');
  expect(Mentions.getMentions(input.value, { split: '::' })).toEqual([
    { prefix: '@', value: 'alice' },
    { prefix: '@', value: 'bob' },
  ]);
});

test('Mentions autoSize clamps to row limits and releases scrolling when text shrinks', () => {
  const props = {
    autoSize: { minRows: 2, maxRows: 3 },
    styles: {
      textarea: {
        lineHeight: '20px',
        padding: '4px',
        boxSizing: 'border-box' as const,
      },
    },
  };
  const view = render(<Mentions {...props} value="" />);
  const textarea = screen.getByRole('textbox');
  let height = 120;
  Object.defineProperty(textarea, 'scrollHeight', { get: () => height });
  view.rerender(<Mentions {...props} value="long" />);
  expect(textarea.style.height).toBe('68px');
  expect(textarea.style.overflowY).toBe('auto');
  height = 28;
  view.rerender(<Mentions {...props} value="short" />);
  expect(textarea.style.height).toBe('48px');
  expect(textarea.style.overflowY).toBe('hidden');
});

test('supports multiple prefixes, a custom split and restores the caret', async () => {
  render(<Mentions options={options} prefix={['@', '#']} split="," />);
  const input = search('#bo');
  fireEvent.click(await screen.findByText('Bob'));
  expect(input).toHaveValue('#bob,');
  await waitFor(() => expect(input.selectionStart).toBe(5));
});

test('keyboard navigation skips disabled options and Enter chooses the active mention', async () => {
  render(
    <Mentions
      options={[
        { value: 'locked', label: 'Locked', disabled: true },
        ...options,
      ]}
    />,
  );
  const input = search('@');
  await screen.findByText('Alice');
  fireEvent.keyDown(input, { key: 'ArrowDown', which: 40, keyCode: 40 });
  fireEvent.keyDown(input, { key: 'Enter', which: 13, keyCode: 13 });
  expect(input).toHaveValue('@bob ');
});

test('Enter confirms composition without inserting a mention', async () => {
  const onSelect = rstest.fn();
  render(<Mentions options={options} onSelect={onSelect} />);
  const input = search('@');
  await screen.findByText('Alice');
  fireEvent.compositionStart(input);
  expect(
    fireEvent.keyDown(input, {
      key: 'Enter',
      keyCode: 13,
      which: 13,
      isComposing: true,
    }),
  ).toBe(true);
  expect(onSelect).not.toHaveBeenCalled();
  expect(input).toHaveValue('@');
  fireEvent.compositionEnd(input);
  fireEvent.keyDown(input, { key: 'Enter', keyCode: 13, which: 13 });
  expect(onSelect).toHaveBeenCalledTimes(1);
  expect(input).toHaveValue('@alice ');
});

test('controlled values are only updated by the owner', () => {
  const onChange = rstest.fn();
  render(<Mentions value="fixed" onChange={onChange} />);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'edit' } });
  expect(onChange).toHaveBeenCalledWith('edit');
  expect(screen.getByRole('textbox')).toHaveValue('fixed');
});

test('an explicitly empty controlled value ignores the default and unaccepted edits', () => {
  const onChange = rstest.fn();
  render(
    <Mentions value={undefined} defaultValue="default" onChange={onChange} />,
  );
  const input = screen.getByRole('textbox');
  expect(input).toHaveValue('');
  fireEvent.change(input, { target: { value: 'draft' } });
  expect(onChange).toHaveBeenCalledExactlyOnceWith('draft');
  expect(input).toHaveValue('');
});

test('loading replaces suggestions with an unselectable spinner', async () => {
  const onSelect = rstest.fn();
  render(<Mentions options={options} loading onSelect={onSelect} />);
  const input = search('@');
  expect(await screen.findByRole('status')).toBeInTheDocument();
  expect(screen.queryByText('Alice')).toBeNull();
  fireEvent.keyDown(input, { key: 'Enter', which: 13, keyCode: 13 });
  expect(onSelect).not.toHaveBeenCalled();
});

test('custom filtering and validateSearch control visible suggestions', async () => {
  render(
    <Mentions
      options={options}
      filterOption={false}
      validateSearch={(value) => !value.includes('!')}
    />,
  );
  const input = search('@x');
  expect(await screen.findByText('Alice')).toBeVisible();
  search('@x!');
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  expect(input).toHaveValue('@x!');
});

test('clear has localized accessible text and emits an empty string', () => {
  const onClear = rstest.fn();
  const onChange = rstest.fn();
  render(
    <TaoProvider locale={zhCN}>
      <Mentions
        defaultValue="Hello @alice"
        allowClear
        onClear={onClear}
        onChange={onChange}
      />
    </TaoProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: '清除' }));
  expect(screen.getByRole('textbox')).toHaveValue('');
  expect(onClear).toHaveBeenCalledOnce();
  expect(onChange).toHaveBeenCalledWith('');
});

test('an error status marks the Mentions textarea invalid', () => {
  render(<Mentions status="error" />);
  expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
});

test('readonly Mentions does not expose a clear action', () => {
  const onChange = rstest.fn();
  render(
    <Mentions readOnly allowClear defaultValue="@alice" onChange={onChange} />,
  );
  expect(screen.getByRole('textbox')).toHaveValue('@alice');
  expect(
    screen.queryByRole('button', { name: 'Clear' }),
  ).not.toBeInTheDocument();
  expect(onChange).not.toHaveBeenCalled();
});

test('supports asynchronously replaced suggestion data', async () => {
  function Async() {
    const [data, setData] = useState<typeof options>();
    return (
      <Mentions options={data} onSearch={() => setData(options)}>
        <Mentions.Option value="legacy">Legacy</Mentions.Option>
      </Mentions>
    );
  }
  render(<Async />);
  search('@');
  expect(await screen.findByText('Alice')).toBeVisible();
  expect(screen.queryByText('Legacy')).toBeNull();
});

test('getMentions matches prefixes and separators while ignoring empty values', () => {
  expect(Mentions.getMentions('Hello @alice @ #topic @bob')).toEqual([
    { prefix: '@', value: 'alice' },
    { prefix: '@', value: 'bob' },
  ]);
  expect(
    Mentions.getMentions('@alice,#topic,#', { prefix: ['@', '#'], split: ',' }),
  ).toEqual([
    { prefix: '@', value: 'alice' },
    { prefix: '#', value: 'topic' },
  ]);
  expect(Mentions.getMentions('')).toEqual([]);
});

test('getMentions extracts mentions from pasted multiline text', () => {
  expect(Mentions.getMentions('Hello\n@alice\r\n@bob\nThanks')).toEqual([
    { prefix: '@', value: 'alice' },
    { prefix: '@', value: 'bob' },
  ]);
});

test('legacy Option children remain selectable', async () => {
  render(
    <Mentions>
      <Mentions.Option value="legacy">Legacy</Mentions.Option>
    </Mentions>,
  );
  const input = search('@');
  fireEvent.click(await screen.findByText('Legacy'));
  expect(input).toHaveValue('@legacy ');
});

test('inherits defaults and exposes themed semantic DOM, focus and native textarea refs', async () => {
  const ref = createRef<MentionsRef>();
  const { container, rerender } = render(
    <TaoProvider size="large" theme={{ mode: 'dark' }}>
      <Mentions
        ref={ref}
        options={options}
        classNames={({ props }) => ({
          root: props.size === 'large' ? 'large-root' : '',
          textarea: 'custom-textarea',
        })}
        styles={{ textarea: { resize: 'none' } }}
        popupRender={(menu) => (
          <>
            {menu}
            <span>Footer</span>
          </>
        )}
      />
    </TaoProvider>,
  );
  act(() => ref.current?.focus());
  expect(screen.getByRole('textbox')).toHaveFocus();
  expect(ref.current?.textarea).toBe(screen.getByRole('textbox'));
  expect(container.querySelector('[data-tao-mentions]')).toHaveClass(
    'large-root',
  );
  expect(screen.getByRole('textbox')).toHaveClass('custom-textarea');
  expect(screen.getByRole('textbox')).toHaveStyle({ resize: 'none' });
  search('@');
  expect(
    (await screen.findByText('Footer')).closest('[data-tao-theme]'),
  ).toHaveAttribute('data-tao-theme', 'dark');
  rerender(
    <TaoProvider disabled>
      <Mentions />
    </TaoProvider>,
  );
  expect(screen.getByRole('textbox')).toBeDisabled();
});

test('maps the public middle size alias to the shared medium control', () => {
  const { container } = render(<Mentions size="middle" />);
  expect(container.querySelector('[data-tao-mentions]')).toHaveAttribute(
    'data-tao-size',
    'medium',
  );
});

test('getMentions prefers longest overlapping prefix and ignores empty prefixes', () => {
  expect(Mentions.getMentions('@@alice @bob', { prefix: ['@', '@@'] })).toEqual(
    [
      { prefix: '@@', value: 'alice' },
      { prefix: '@', value: 'bob' },
    ],
  );
  expect(Mentions.getMentions('hello @alice', { prefix: '' })).toEqual([]);
  expect(Mentions.getMentions('hello @alice', { prefix: ['', '@'] })).toEqual([
    { prefix: '@', value: 'alice' },
  ]);
});
