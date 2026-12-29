import { expect, rs, test } from '@rstest/core';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { Cascader } from '../../src/components/cascader/cascader';

const root = { value: 'a', label: 'Alpha' };
const extra = { value: 'b', label: 'Beta' };

test('clearing a Cascader keeps selected paths with disabled parents or locked checkboxes', () => {
  const change = rs.fn();
  render(
    <Cascader
      multiple
      allowClear
      defaultValue={[['a', 'b'], ['b'], ['c']]}
      options={[
        { ...root, disabled: true, children: [extra] },
        { ...extra, disableCheckbox: true },
        { value: 'c', label: 'Gamma' },
      ]}
      onChange={change}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(change.mock.calls[0]?.[0]).toEqual([['a', 'b'], ['b']]);
  expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
});

test.each(['disabled', 'disableCheckbox'])(
  'mobile confirmation retains committed items that became %s after deselection',
  (flag) => {
    const change = rs.fn();
    const picker = (locked: boolean) => (
      <Cascader
        mobile
        multiple
        defaultOpen
        defaultValue={[['a']]}
        options={[{ ...root, [flag]: locked }, extra]}
        onChange={change}
      />
    );
    const view = render(picker(false));
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.click(dialog.getByText('Alpha'));
    fireEvent.click(dialog.getByText('Beta'));
    view.rerender(picker(true));
    fireEvent.click(dialog.getByRole('button', { name: 'Done' }));
    expect(change.mock.calls[0]?.[0]).toEqual([['a'], ['b']]);
  },
);

test('mobile confirmation drops additions whose checkbox was locked', () => {
  const change = rs.fn();
  const picker = (disableCheckbox: boolean) => (
    <Cascader
      mobile
      multiple
      defaultOpen
      options={[{ ...root, disableCheckbox }]}
      onChange={change}
    />
  );
  const view = render(picker(false));
  const dialog = within(screen.getByRole('dialog'));
  fireEvent.click(dialog.getByText('Alpha'));
  view.rerender(picker(true));
  fireEvent.click(dialog.getByRole('button', { name: 'Done' }));
  expect(change).not.toHaveBeenCalled();
});

test('mobile confirmation drops draft children of a disabled branch', () => {
  const change = rs.fn();
  const picker = (disabled: boolean) => (
    <Cascader
      mobile
      multiple
      checkStrictly
      defaultOpen
      options={[{ ...root, disabled, children: [extra] }]}
      onChange={change}
    />
  );
  const view = render(picker(false));
  const dialog = within(screen.getByRole('dialog'));
  fireEvent.click(dialog.getByText('Alpha'));
  fireEvent.click(dialog.getByText('Beta'));
  view.rerender(picker(true));
  fireEvent.click(dialog.getByRole('button', { name: 'Done' }));
  expect(change).not.toHaveBeenCalled();
});

test('disabling an expanded branch closes its interactive children', () => {
  const picker = (disabled: boolean) => (
    <Cascader
      defaultOpen
      options={[{ ...root, disabled, children: [extra] }]}
    />
  );
  const view = render(picker(false));
  fireEvent.click(screen.getByText('Alpha'));
  expect(screen.getByText('Beta')).toBeVisible();
  view.rerender(picker(true));
  expect(screen.queryByText('Beta')).toBeNull();
});

test('backspace skips a tag with a locked checkbox', () => {
  const change = rs.fn();
  render(
    <Cascader
      multiple
      defaultValue={[['a'], ['b']]}
      options={[root, { ...extra, disableCheckbox: true }]}
      onChange={change}
    />,
  );
  fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Backspace' });
  expect(change.mock.calls[0]?.[0]).toEqual([['b']]);
});

test('a custom tag cannot remove a disabled selection', () => {
  const change = rs.fn();
  render(
    <Cascader
      multiple
      defaultValue={[['a']]}
      options={[{ ...root, disabled: true }]}
      onChange={change}
      tagRender={({ onClose }) => (
        <button type="button" onClick={onClose}>
          Close
        </button>
      )}
    />,
  );
  fireEvent.click(screen.getByText('Close'));
  expect(change).not.toHaveBeenCalled();
});

test('a custom trigger can cancel opening', () => {
  const onOpenChange = rs.fn();
  render(
    <Cascader options={[root]} onOpenChange={onOpenChange}>
      <button type="button" onClick={(event) => event.preventDefault()}>
        Pick
      </button>
    </Cascader>,
  );
  fireEvent.click(screen.getByText('Pick'));
  expect(onOpenChange).not.toHaveBeenCalled();
});

test('a custom trigger forwards focus and blur to the field and its own handlers', () => {
  const focus = rs.fn();
  const blur = rs.fn();
  const inner = rs.fn();
  render(
    <Cascader options={[root]} onFocus={focus} onBlur={blur}>
      <button type="button" onBlur={inner}>
        Pick
      </button>
    </Cascader>,
  );
  fireEvent.focus(screen.getByText('Pick'));
  fireEvent.blur(screen.getByText('Pick'));
  expect(inner).toHaveBeenCalledOnce();
  expect(focus).toHaveBeenCalledOnce();
  expect(blur).toHaveBeenCalledOnce();
});

test('a disabled custom trigger does not remove tags from the keyboard', () => {
  const change = rs.fn();
  render(
    <Cascader
      disabled
      multiple
      defaultValue={[['a']]}
      options={[root]}
      onChange={change}
    >
      <button type="button">Pick</button>
    </Cascader>,
  );
  fireEvent.keyDown(screen.getByText('Pick'), { key: 'Backspace' });
  expect(change).not.toHaveBeenCalled();
});

test('a disabled Cascader custom button does not run its click handler', () => {
  const click = rs.fn();
  render(
    <Cascader disabled options={[root]}>
      <button type="button" onClick={click}>
        Pick
      </button>
    </Cascader>,
  );
  const trigger = screen.getByText('Pick');
  fireEvent.click(trigger);
  expect(click).not.toHaveBeenCalled();
  expect(trigger).toBeDisabled();
});

test('custom trigger keyboard handlers receive the same events as the built-in selector', () => {
  const keys: string[] = [];
  render(
    <Cascader
      options={[root]}
      onKeyDown={(e) => keys.push(`outer ${e.key}`)}
      onKeyUp={(e) => keys.push(`up ${e.key}`)}
    >
      <button
        type="button"
        onKeyDown={(e) => {
          keys.push(`inner ${e.key}`);
          e.preventDefault();
        }}
      >
        Pick
      </button>
    </Cascader>,
  );
  const trigger = screen.getByText('Pick');
  fireEvent.keyDown(trigger, { key: 'ArrowDown' });
  fireEvent.keyUp(trigger, { key: 'ArrowDown' });
  expect(keys).toEqual(['inner ArrowDown', 'outer ArrowDown', 'up ArrowDown']);
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
});
