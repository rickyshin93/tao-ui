import { expect, rs, test } from '@rstest/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Select } from '../../src/components/select/select';

const alpha = { value: 'a', label: 'Alpha' };
const beta = { value: 'b', label: 'Beta' };

test.each(['removed', 'disabled'])(
  'a %s draft item releases its slot before Done',
  (reason) => {
    const change = rs.fn();
    const picker = (available: boolean) => (
      <Select
        mobile
        open
        mode="multiple"
        maxCount={1}
        onChange={change}
        options={
          available
            ? [alpha, beta]
            : reason === 'removed'
              ? [beta]
              : [{ ...alpha, disabled: true }, beta]
        }
      />
    );
    const view = render(picker(true));
    fireEvent.click(screen.getByRole('button', { name: 'Alpha' }));
    view.rerender(picker(false));
    const other = screen.getByRole('button', { name: 'Beta' });
    expect(other).toBeEnabled();
    fireEvent.click(other);
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(change).toHaveBeenCalledExactlyOnceWith(['b'], [beta]);
  },
);

test('a mobile form reset discards pending selections even if the owner keeps the drawer open', async () => {
  const change = rs.fn();
  const { container } = render(
    <form>
      <Select
        mobile
        open
        mode="multiple"
        options={[alpha, beta]}
        defaultValue={['a']}
        onChange={change}
      />
    </form>,
  );
  const form = container.querySelector('form')!;
  const choice = screen.getByRole('button', { name: 'Beta' });
  fireEvent.click(choice);
  form.addEventListener('reset', (event) => event.preventDefault(), {
    once: true,
  });
  await act(async () => form.reset());
  expect(choice).toHaveAttribute('aria-pressed', 'true');
  await act(async () => form.reset());
  expect(screen.getByRole('button', { name: 'Beta' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  expect(screen.getByRole('button', { name: 'Alpha' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(change).not.toHaveBeenCalled();
});

test('clearing a searchable selection resets the highlight for the next opening', () => {
  const change = rs.fn();
  const { container } = render(
    <Select
      mobile={false}
      defaultValue="b"
      showSearch
      allowClear
      options={[alpha, beta]}
      onChange={change}
    />,
  );
  fireEvent.click(container.querySelector('[data-tao-select-clear]')!);
  const input = screen.getByRole('combobox');
  fireEvent.keyDown(input, { key: 'Enter' });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(change.mock.calls.at(-1)?.[0]).toBe('a');
});

test('the keyboard highlight scrolls its grouped list without moving focus', () => {
  render(
    <Select
      mobile={false}
      showSearch
      defaultOpen
      options={[{ value: 'group', label: 'Group', options: [alpha, beta] }]}
    />,
  );
  const input = screen.getByRole('combobox');
  const list = screen.getByRole('listbox');
  const item = screen.getByRole('option', { name: 'Beta' });
  Object.defineProperties(list, {
    clientHeight: { value: 100 },
    scrollHeight: { value: 300 },
  });
  list.getBoundingClientRect = () => new DOMRect(0, 50, 200, 100);
  item.getBoundingClientRect = () =>
    new DOMRect(0, 200 - list.scrollTop, 200, 30);
  input.focus();
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  expect(item).toHaveAttribute('data-highlighted');
  expect(list.scrollTop).toBe(80);
  expect(input).toHaveFocus();
});

test.each([false, true])(
  'an initially open Select mounts its menu inside the requested portal host (search=%s)',
  (search) => {
    const { container } = render(
      <section>
        <Select
          defaultOpen
          mobile={false}
          showSearch={search}
          options={[alpha, beta]}
          getPopupContainer={(trigger) => trigger.closest('section')!}
        />
      </section>,
    );
    expect(container.querySelector('section')).toContainElement(
      screen.getByRole('option', { name: 'Beta' }),
    );
  },
);

test('a pending search focus does not steal focus after the popup closes', async () => {
  const { rerender } = render(
    <>
      <Select showSearch mobile={false} options={[alpha, beta]} />
      <input aria-label="Next" />
    </>,
  );
  const input = screen.getByRole('combobox');
  input.focus();
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  rerender(
    <>
      <Select showSearch open={false} mobile={false} options={[alpha, beta]} />
      <input aria-label="Next" />
    </>,
  );
  const next = screen.getByLabelText('Next');
  next.focus();
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  expect(next).toHaveFocus();
});
