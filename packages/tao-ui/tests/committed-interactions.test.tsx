import { expect, rs, test } from '@rstest/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import {
  createRef,
  type ReactNode,
  startTransition,
  Suspense,
  useState,
} from 'react';
import {
  Carousel,
  type CarouselRef,
} from '../src/components/carousel/carousel';
import { Drawer } from '../src/components/drawer/drawer';
import { Form, type FormInstance } from '../src/components/form';
import { Image } from '../src/components/image/image';
import { Select } from '../src/components/select/select';
import { Transfer } from '../src/components/transfer/transfer';

function suspendUpdate(content: (next: boolean) => ReactNode) {
  const pending = new Promise<never>(() => {});
  const block = rs.fn(() => {
    throw pending;
  });
  function Blocker() {
    return block();
  }
  function Fixture() {
    const [next, setNext] = useState(false);
    return (
      <>
        <button
          type="button"
          onClick={() => startTransition(() => setNext(true))}
        >
          Switch
        </button>
        <Suspense fallback="Waiting">
          {content(next)}
          {next && <Blocker />}
        </Suspense>
      </>
    );
  }
  render(<Fixture />);
  fireEvent.click(screen.getByText('Switch'));
  expect(block).toHaveBeenCalled();
  expect(screen.queryByText('Waiting')).toBeNull();
}

test('visible Transfer rows use their committed selection handler', () => {
  const current = rs.fn();
  const next = rs.fn();
  suspendUpdate((pending) => (
    <Transfer
      dataSource={[{ key: 'one', title: 'One' }]}
      onSelectChange={pending ? next : current}
    />
  ));
  fireEvent.click(screen.getByRole('checkbox', { name: 'One' }));
  expect(current).toHaveBeenCalledExactlyOnceWith(['one'], []);
  expect(next).not.toHaveBeenCalled();
});

test('a visible carousel delivers both navigation callbacks to the committed view', () => {
  const ref = createRef<CarouselRef>();
  const before = rs.fn();
  const after = rs.fn();
  const next = rs.fn();
  suspendUpdate((pending) => (
    <Carousel
      ref={ref}
      beforeChange={pending ? next : before}
      afterChange={pending ? next : after}
    >
      <div>First</div>
      <div>Second</div>
    </Carousel>
  ));
  act(() => ref.current!.next());
  expect(before).toHaveBeenCalledExactlyOnceWith(0, 1);
  expect(after).toHaveBeenCalledExactlyOnceWith(1);
  expect(next).not.toHaveBeenCalled();
});

test('an image preview opens the committed group at the clicked index', () => {
  const current = rs.fn();
  const next = rs.fn();
  suspendUpdate((pending) => (
    <Image.PreviewGroup
      items={pending ? ['second', 'first'] : ['first', 'second']}
      preview={{ open: false, onOpenChange: pending ? next : current }}
    >
      <Image src="second" alt="Second" />
    </Image.PreviewGroup>
  ));
  fireEvent.click(screen.getByRole('button', { name: 'Second' }));
  expect(current).toHaveBeenCalledExactlyOnceWith(true, { current: 1 });
  expect(next).not.toHaveBeenCalled();
});

test('a visible drawer ends its drag with the committed handler', () => {
  const end = rs.fn();
  const next = rs.fn();
  suspendUpdate((pending) => (
    <Drawer open resizable={{ onResizeEnd: pending ? next : end }} />
  ));
  const dragger = screen
    .getByRole('dialog')
    .querySelector<HTMLDivElement>('[data-tao-drawer-dragger]')!;
  dragger.setPointerCapture = rs.fn();
  dragger.hasPointerCapture = () => false;
  fireEvent.pointerDown(dragger, { pointerId: 2, button: 0 });
  fireEvent.pointerUp(dragger, { pointerId: 2 });
  expect(end).toHaveBeenCalledTimes(1);
  expect(next).not.toHaveBeenCalled();
});

test('arrow navigation uses the currently visible gallery', () => {
  const change = rs.fn();
  const next = rs.fn();
  suspendUpdate((pending) => (
    <Image.PreviewGroup
      items={['first', 'second']}
      preview={{ open: true, onChange: pending ? next : change }}
    />
  ));
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowRight' });
  expect(change).toHaveBeenCalledExactlyOnceWith(1, 0);
  expect(next).not.toHaveBeenCalled();
});

test('a suspended close cannot focus the trigger behind an open mobile select', async () => {
  const change = rs.fn();
  suspendUpdate((pending) => (
    <Select
      mobile
      open={!pending}
      onOpenChange={change}
      options={[{ value: 'one', label: 'First' }]}
    />
  ));
  const focus = rs.spyOn(
    document.querySelector<HTMLElement>('[data-tao-select]')!,
    'focus',
  );
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  expect(change).toHaveBeenCalledWith(false);
  expect(focus).not.toHaveBeenCalled();
});

test('visible form input notifies the committed owner', () => {
  const current = rs.fn();
  const next = rs.fn();
  suspendUpdate((pending) => (
    <Form onValuesChange={pending ? next : current}>
      <Form.Item name="title">
        <input />
      </Form.Item>
    </Form>
  ));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'a' } });
  expect(current).toHaveBeenCalledExactlyOnceWith(
    { title: 'a' },
    { title: 'a' },
  );
  expect(next).not.toHaveBeenCalled();
});

test.each(['item', 'list'])(
  'a suspended form cannot replace the visible %s validation rules',
  async (kind) => {
    const ref = createRef<FormInstance>();
    suspendUpdate((pending) => {
      const rules = [
        { required: true, message: pending ? 'Pending' : 'Committed' },
      ];
      return (
        <Form ref={ref}>
          {kind === 'item' ? (
            <Form.Item name="title" rules={rules}>
              <input />
            </Form.Item>
          ) : (
            <Form.List name="title" rules={rules}>
              {() => null}
            </Form.List>
          )}
        </Form>
      );
    });
    await act(async () => {
      await expect(ref.current!.validateFields()).rejects.toMatchObject({
        message: 'Committed',
      });
    });
  },
);
