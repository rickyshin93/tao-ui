import { expect, rstest, test } from '@rstest/core';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { useState } from 'react';
import { Image } from '../../src/components/image/image';

const source =
  'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"/>';

type TransformInfo = {
  action: string;
  transform: {
    x: number;
    y: number;
    scale: number;
    rotate: number;
    flipX: boolean;
    flipY: boolean;
  };
};

function openPreview(preview: Record<string, unknown> = {}) {
  const onTransform = rstest.fn<(info: TransformInfo) => void>();
  const onOpenChange = rstest.fn<(open: boolean) => void>();
  render(
    <Image
      src={source}
      alt="Photo"
      preview={{ onTransform, onOpenChange, ...preview }}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Photo' }));
  const last = () => onTransform.mock.calls.at(-1)?.[0];
  return { onTransform, onOpenChange, last };
}

test('zoom buttons scale within min and max and disable at the limits', async () => {
  const { last } = openPreview({ maxScale: 2.25 });
  const zoomIn = await screen.findByRole('button', { name: 'Zoom in' });
  const zoomOut = screen.getByRole('button', { name: 'Zoom out' });
  expect(zoomOut).toBeDisabled();
  fireEvent.click(zoomIn);
  await waitFor(() => expect(last()?.transform.scale).toBe(1.5));
  expect(zoomOut).not.toBeDisabled();
  fireEvent.click(zoomIn);
  await waitFor(() => expect(last()?.transform.scale).toBe(2.25));
  expect(zoomIn).toBeDisabled();
  fireEvent.click(zoomOut);
  await waitFor(() =>
    expect(last()).toMatchObject({
      action: 'zoomOut',
      transform: { scale: 1.5 },
    }),
  );
});

test('rotate and flip actions update the image transform', async () => {
  const { last } = openPreview();
  fireEvent.click(await screen.findByRole('button', { name: 'Rotate left' }));
  await waitFor(() =>
    expect(last()).toMatchObject({
      action: 'rotateLeft',
      transform: { rotate: -90 },
    }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Flip horizontally' }));
  await waitFor(() =>
    expect(last()).toMatchObject({
      action: 'flipX',
      transform: { flipX: true, rotate: -90 },
    }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Flip vertically' }));
  await waitFor(() =>
    expect(last()).toMatchObject({
      action: 'flipY',
      transform: { flipX: true, flipY: true },
    }),
  );
  const image = screen.getByRole('dialog').querySelector('img')!;
  await waitFor(() =>
    expect(image.style.transform).toBe(
      'translate3d(0px, 0px, 0) scale3d(-1, -1, 1) rotate(-90deg)',
    ),
  );
});

test('wheel and double click zoom around the pointer', async () => {
  const { last } = openPreview();
  const image = (await screen.findByRole('dialog')).querySelector('img')!;
  fireEvent.wheel(image, { deltaY: -100 });
  await waitFor(() =>
    expect(last()).toMatchObject({
      action: 'wheel',
      transform: { scale: 1.5 },
    }),
  );
  fireEvent.wheel(image, { deltaY: 100 });
  await waitFor(() =>
    expect(last()).toMatchObject({ action: 'wheel', transform: { scale: 1 } }),
  );
  fireEvent.doubleClick(image);
  await waitFor(() =>
    expect(last()).toMatchObject({
      action: 'doubleClick',
      transform: { scale: 1.5 },
    }),
  );
  fireEvent.doubleClick(image);
  await waitFor(() =>
    expect(last()).toMatchObject({
      action: 'doubleClick',
      transform: { scale: 1, x: 0, y: 0 },
    }),
  );
});

test('wheel zoom can be disabled', async () => {
  const { onTransform } = openPreview({ wheel: false });
  const image = (await screen.findByRole('dialog')).querySelector('img')!;
  fireEvent.wheel(image, { deltaY: -100 });
  await new Promise((resolve) => setTimeout(resolve, 30));
  expect(onTransform).not.toHaveBeenCalled();
});

test('custom toolbars can reset the transform', async () => {
  const onTransform = rstest.fn<(info: TransformInfo) => void>();
  render(
    <Image
      src={source}
      alt="Photo"
      preview={{
        open: true,
        onTransform,
        actionsRender: (_, { actions, transform }) => (
          <>
            <button type="button" onClick={actions.onZoomIn}>
              Bigger {transform.scale}
            </button>
            <button type="button" onClick={actions.onReset}>
              Reset
            </button>
          </>
        ),
      }}
    />,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Bigger 1' }));
  expect(
    await screen.findByRole('button', { name: 'Bigger 1.5' }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
  await waitFor(() =>
    expect(onTransform.mock.calls.at(-1)?.[0]).toMatchObject({
      action: 'reset',
      transform: { scale: 1 },
    }),
  );
});

test('Escape and the mask close the preview; a non-closable mask does not', async () => {
  const { onOpenChange } = openPreview();
  const dialog = await screen.findByRole('dialog', { name: 'Photo' });
  fireEvent.keyDown(dialog, { key: 'Escape', keyCode: 27 });
  expect(onOpenChange).toHaveBeenLastCalledWith(false);
  fireEvent.click(screen.getByRole('button', { name: 'Photo' }));
  fireEvent.click(
    (await screen.findByRole('dialog')).querySelector(
      '.tao-image-preview-mask',
    )!,
  );
  expect(onOpenChange.mock.calls).toEqual([[true], [false], [true], [false]]);
});

test('a non-closable mask keeps the preview open', async () => {
  const onOpenChange = rstest.fn();
  render(
    <Image
      src={source}
      alt="Photo"
      preview={{ open: true, mask: { closable: false }, onOpenChange }}
    />,
  );
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(dialog.querySelector('.tao-image-preview-mask')!);
  expect(onOpenChange).not.toHaveBeenCalled();
});

test('closeIcon can replace or hide the close button', async () => {
  const { rerender } = render(
    <Image
      src={source}
      alt="Photo"
      preview={{ open: true, closeIcon: <span>Dismiss</span> }}
    />,
  );
  expect(await screen.findByText('Dismiss')).toBeInTheDocument();
  rerender(
    <Image
      src={source}
      alt="Photo"
      preview={{ open: true, closeIcon: false }}
    />,
  );
  expect(
    screen.getByRole('dialog').querySelector('.tao-image-preview-close'),
  ).toBeNull();
});

test('imageRender, preview src and zIndex customize the preview', async () => {
  render(
    <Image
      src={source}
      alt="Photo"
      width={120}
      preview={{
        open: true,
        src: `${source}#large`,
        zIndex: 2345,
        imageRender: (node, { image, transform }) => (
          <figure>
            {node}
            <figcaption>
              {image.url.endsWith('#large') ? 'large' : 'small'} {image.width}{' '}
              {transform.scale}
            </figcaption>
          </figure>
        ),
      }}
    />,
  );
  const dialog = await screen.findByRole('dialog');
  expect(screen.getByText('large 120 1')).toBeInTheDocument();
  expect(dialog.querySelector('img')).toHaveAttribute('src', `${source}#large`);
  expect(dialog).toHaveStyle({ zIndex: '2345' });
});

// happy-dom fires `load` synchronously for data: URLs, so use a remote URL.
const remote = 'https://example.invalid/photo.png';

test('a custom placeholder covers the image until it loads', () => {
  const { container } = render(
    <Image src={remote} alt="Photo" placeholder={<span>Loading photo</span>} />,
  );
  expect(screen.getByText('Loading photo')).toBeInTheDocument();
  fireEvent.load(container.querySelector('img')!);
  expect(screen.queryByText('Loading photo')).toBeNull();
});

test('a failed image swaps in the fallback for the thumbnail and preview', async () => {
  const onError = rstest.fn();
  const { container } = render(
    <Image src={remote} fallback={source} alt="Photo" onError={onError} />,
  );
  const thumbnail = container.querySelector('img')!;
  fireEvent.error(thumbnail);
  expect(onError).toHaveBeenCalledTimes(1);
  expect(thumbnail).toHaveAttribute('src', source);
  expect(screen.getByRole('button', { name: 'Photo' })).toHaveClass(
    'tao-image-error',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Photo' }));
  const preview = (await screen.findByRole('dialog')).querySelector('img')!;
  fireEvent.error(preview);
  expect(preview).toHaveAttribute('src', source);
});

test('cover placement and custom cover node render on the trigger', () => {
  const { container } = render(
    <Image
      src={source}
      alt="Photo"
      preview={{ cover: { coverNode: 'View', placement: 'bottom' } }}
    />,
  );
  const cover = container.querySelector('.tao-image-cover');
  expect(cover).toHaveTextContent('View');
  expect(cover).toHaveClass('tao-image-cover-bottom');
});

test('group arrows navigate with the keyboard and switches disable at the ends', async () => {
  const onChange = rstest.fn();
  render(
    <Image.PreviewGroup preview={{ onChange }}>
      <Image src={`${source}#a`} alt="First" />
      <Image src={`${source}#b`} alt="Second" />
      <Image src={`${source}#c`} alt="Third" />
    </Image.PreviewGroup>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Second' }));
  const dialog = await screen.findByRole('dialog');
  expect(screen.getByText('2 / 3')).toBeInTheDocument();
  fireEvent.keyDown(dialog, { key: 'ArrowRight', keyCode: 39 });
  expect(onChange).toHaveBeenLastCalledWith(2, 1);
  expect(dialog.querySelector('img')).toHaveAttribute('src', `${source}#c`);
  expect(dialog.querySelector('.tao-image-preview-switch-next')).toBeDisabled();
  fireEvent.keyDown(dialog, { key: 'ArrowRight', keyCode: 39 });
  expect(onChange).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(dialog, { key: 'ArrowLeft', keyCode: 37 });
  fireEvent.keyDown(dialog, { key: 'ArrowLeft', keyCode: 37 });
  expect(onChange).toHaveBeenLastCalledWith(0, 1);
  expect(dialog.querySelector('.tao-image-preview-switch-prev')).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
});

test('group items, controlled current and countRender drive the preview', async () => {
  function Gallery() {
    const [current, setCurrent] = useState(1);
    return (
      <Image.PreviewGroup
        items={[`${source}#a`, { src: `${source}#b`, alt: 'Bee' }]}
        preview={{
          open: true,
          current,
          onChange: setCurrent,
          countRender: (index, total) => `Photo ${index} of ${total}`,
        }}
      />
    );
  }
  render(<Gallery />);
  const dialog = await screen.findByRole('dialog');
  expect(screen.getByText('Photo 2 of 2')).toBeInTheDocument();
  expect(dialog.querySelector('img')).toHaveAttribute('alt', 'Bee');
  fireEvent.click(dialog.querySelector('.tao-image-preview-switch-prev')!);
  expect(screen.getByText('Photo 1 of 2')).toBeInTheDocument();
  expect(dialog.querySelector('img')).toHaveAttribute('src', `${source}#a`);
});

test('a shrinking preview group stays on a valid image and closes when empty', async () => {
  const items = [`${source}#a`, `${source}#b`, `${source}#c`];
  const group = (count: number) => (
    <Image.PreviewGroup items={items.slice(0, count)}>
      <Image src={items[2]} alt="Open gallery" />
    </Image.PreviewGroup>
  );
  const view = render(group(3));
  fireEvent.click(screen.getByRole('button', { name: 'Open gallery' }));
  const dialog = await screen.findByRole('dialog');
  expect(dialog.querySelector('img')).toHaveAttribute('src', items[2]);
  view.rerender(group(2));
  expect(dialog.querySelector('img')).toHaveAttribute('src', items[1]);
  expect(screen.getByText('2 / 2')).toBeInTheDocument();
  view.rerender(group(0));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  view.rerender(group(3));
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('controlled previews wait for items and retain the requested index when items return', async () => {
  const items = [`${source}#a`, `${source}#b`];
  const group = (count: number) => (
    <Image.PreviewGroup
      items={items.slice(0, count)}
      preview={{ open: true, current: 1 }}
    />
  );
  const view = render(group(0));
  expect(screen.queryByRole('dialog')).toBeNull();
  view.rerender(group(1));
  const dialog = await screen.findByRole('dialog');
  expect(dialog.querySelector('img')).toHaveAttribute('src', items[0]);
  view.rerender(group(2));
  expect(dialog.querySelector('img')).toHaveAttribute('src', items[1]);
});

test('group transforms reset when switching images', async () => {
  const onTransform = rstest.fn<(info: TransformInfo) => void>();
  render(
    <Image.PreviewGroup preview={{ onTransform }}>
      <Image src={`${source}#a`} alt="First" />
      <Image src={`${source}#b`} alt="Second" />
    </Image.PreviewGroup>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'First' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Rotate right' }));
  await waitFor(() =>
    expect(onTransform.mock.calls.at(-1)?.[0].transform.rotate).toBe(90),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() =>
    expect(onTransform.mock.calls.at(-1)?.[0]).toMatchObject({
      action: 'next',
      transform: { rotate: 0 },
    }),
  );
});

test('only committed image changes reset the transform of a controlled group', async () => {
  const onChange = rstest.fn();
  const gallery = (current: number) => (
    <Image.PreviewGroup
      items={[`${source}#a`, `${source}#b`]}
      preview={{ open: true, current, onChange }}
    />
  );
  const { rerender } = render(gallery(0));
  const image = (await screen.findByRole('dialog')).querySelector('img')!;
  fireEvent.click(screen.getByRole('button', { name: 'Rotate right' }));
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(onChange).toHaveBeenCalledExactlyOnceWith(1, 0);
  expect(image.style.transform).toContain('rotate(90deg)');
  rerender(gallery(1));
  expect(image.style.transform).toContain('rotate(0deg)');
});

test('gallery shortcuts leave editable toolbar controls and cancelled key presses alone', async () => {
  const onChange = rstest.fn();
  render(
    <Image.PreviewGroup
      items={[`${source}#a`, `${source}#b`]}
      preview={{
        open: true,
        current: 0,
        onChange,
        actionsRender: () => (
          <>
            <input aria-label="Caption" />
            <button type="button" onKeyDown={(e) => e.preventDefault()}>
              Custom
            </button>
          </>
        ),
      }}
    />,
  );
  const dialog = await screen.findByRole('dialog');
  fireEvent.keyDown(screen.getByLabelText('Caption'), { key: 'ArrowRight' });
  fireEvent.keyDown(screen.getByText('Custom'), { key: 'ArrowRight' });
  fireEvent.keyDown(dialog, { key: 'ArrowRight', altKey: true });
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.keyDown(dialog, { key: 'ArrowRight' });
  expect(onChange).toHaveBeenCalledExactlyOnceWith(1, 0);
});

test('mutating a transform callback payload cannot alter the image or its next zoom', async () => {
  openPreview({
    onTransform: ({ transform }: TransformInfo) => {
      transform.scale = 8;
    },
  });
  const image = (await screen.findByRole('dialog')).querySelector('img')!;
  const zoom = screen.getByRole('button', { name: 'Zoom in' });
  fireEvent.click(zoom);
  expect(image.style.transform).toContain('scale3d(1.5, 1.5, 1)');
  fireEvent.click(zoom);
  expect(image.style.transform).toContain('scale3d(2.25, 2.25, 1)');
});

test('losing pointer capture ends panning even without a pointerup', async () => {
  const { onTransform } = openPreview();
  const dialog = await screen.findByRole('dialog');
  const image = dialog.querySelector('img')!;
  fireEvent.pointerDown(image, { pointerId: 3, button: 0, clientX: 10 });
  fireEvent.lostPointerCapture(image, { pointerId: 3 });
  onTransform.mockClear();
  fireEvent.pointerMove(image, { pointerId: 3, clientX: 50 });
  expect(onTransform).not.toHaveBeenCalled();
  expect(dialog).not.toHaveAttribute('data-tao-moving');
});

test('images that cannot preview are skipped by the group', async () => {
  render(
    <Image.PreviewGroup>
      <Image src={`${source}#a`} alt="First" />
      <Image src={`${source}#b`} alt="Static" preview={false} />
      <Image src={`${source}#c`} alt="Third" />
    </Image.PreviewGroup>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Third' }));
  await screen.findByRole('dialog');
  expect(screen.getByText('2 / 2')).toBeInTheDocument();
});

test('dragging the preview image pans it and snaps back on release', async () => {
  const { last } = openPreview();
  const image = (await screen.findByRole('dialog')).querySelector('img')!;
  fireEvent.pointerDown(image, {
    button: 0,
    pointerId: 1,
    clientX: 10,
    clientY: 10,
  });
  fireEvent.pointerMove(image, { pointerId: 1, clientX: 40, clientY: 30 });
  expect(last()).toMatchObject({ action: 'move', transform: { x: 30, y: 20 } });
  expect(image.style.transform).toContain('translate3d(30px, 20px, 0)');
  fireEvent.pointerUp(image, { pointerId: 1 });
  // happy-dom has no layout, so the image always fits and recenters.
  expect(last()).toMatchObject({
    action: 'dragRebound',
    transform: { x: 0, y: 0 },
  });
});

test('movable false disables panning', async () => {
  const { onTransform } = openPreview({ movable: false });
  const image = (await screen.findByRole('dialog')).querySelector('img')!;
  fireEvent.pointerDown(image, { button: 0, pointerId: 1, clientX: 10 });
  fireEvent.pointerMove(image, { pointerId: 1, clientX: 40 });
  expect(onTransform).not.toHaveBeenCalled();
});

test('a two-finger pinch zooms and settles at the minimum scale', async () => {
  const { last } = openPreview();
  const image = (await screen.findByRole('dialog')).querySelector('img')!;
  const touch = (pointerId: number, clientX: number) => ({
    button: 0,
    pointerId,
    clientX,
    clientY: 0,
  });
  fireEvent.pointerDown(image, touch(1, 100));
  fireEvent.pointerDown(image, touch(2, 200));
  fireEvent.pointerMove(image, touch(2, 300));
  expect(last()).toMatchObject({
    action: 'touchZoom',
    transform: { scale: 2 },
  });
  fireEvent.pointerMove(image, touch(2, 125));
  expect(last()?.transform.scale).toBeCloseTo(0.25);
  fireEvent.pointerUp(image, touch(2, 125));
  fireEvent.pointerUp(image, touch(1, 100));
  expect(last()).toMatchObject({
    action: 'touchZoom',
    transform: { scale: 1, x: 0, y: 0 },
  });
});

test('the preview is a modal dialog that locks scroll and restores focus', async () => {
  const afterOpenChange = rstest.fn();
  const onOpenChange = rstest.fn();
  render(
    <Image
      src={source}
      alt="Photo"
      preview={{ afterOpenChange, onOpenChange }}
    />,
  );
  const trigger = screen.getByRole('button', { name: 'Photo' });
  act(() => trigger.focus());
  fireEvent.keyDown(trigger, { key: ' ' });
  const dialog = await screen.findByRole('dialog');
  expect(dialog).toHaveAttribute('aria-modal', 'true');
  expect(dialog).toHaveFocus();
  expect(document.body).toHaveAttribute('data-scroll-locked');
  expect(afterOpenChange).toHaveBeenLastCalledWith(true);
  fireEvent.keyDown(dialog, { key: 'Escape' });
  expect(onOpenChange).toHaveBeenLastCalledWith(false);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(trigger).toHaveFocus();
  expect(document.body).not.toHaveAttribute('data-scroll-locked');
  expect(afterOpenChange).toHaveBeenLastCalledWith(false);
});
