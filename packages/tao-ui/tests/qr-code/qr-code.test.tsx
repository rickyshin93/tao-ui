import { createHash } from 'node:crypto';
import { expect, test } from '@rstest/core';
import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import {
  QRCode,
  type QRCodeProps,
  type QRCodeRef,
} from '../../src/components/qr-code/qr-code';
import { zhCN } from '../../src/provider/locale';
import { TaoProvider } from '../../src/provider/tao-provider';

test('SVG encodes values and reacts to error level, segment, margin and icon changes', () => {
  const { container, rerender } = render(
    <QRCode
      type="svg"
      value="tao-ui"
      aria-label="Open tao-ui"
      color="#123456"
      bgColor="#ffffff"
      boostLevel={false}
    />,
  );
  const firstPath = container
    .querySelector('path:last-of-type')!
    .getAttribute('d');
  expect(
    screen.getByRole('img', { name: 'Open tao-ui' }).tagName.toLowerCase(),
  ).toBe('svg');
  expect(
    container.querySelector('path:last-of-type')!.getAttribute('fill'),
  ).toBe('#123456');
  rerender(
    <QRCode
      type="svg"
      value={['tao', 'ui']}
      errorLevel="H"
      marginSize={4}
      icon="/logo.svg"
      iconSize={{ width: 24, height: 18 }}
    />,
  );
  expect(
    container.querySelector('path:last-of-type')!.getAttribute('d'),
  ).not.toBe(firstPath);
  expect(container.querySelector('image')!.getAttribute('href')).toBe(
    '/logo.svg',
  );
});

test('ARIA references name and describe the rendered QR image', () => {
  render(
    <>
      <h2 id="qr-label">Connect your device</h2>
      <p id="qr-description">Scan with your camera</p>
      <QRCode
        type="svg"
        value="pair-device"
        aria-labelledby="qr-label"
        aria-describedby="qr-description"
      />
    </>,
  );
  expect(
    screen.getByRole('img', { name: 'Connect your device' }),
  ).toHaveAccessibleDescription('Scan with your camera');
});

test('expired, scanned and custom status renderers receive locale and refresh behavior', () => {
  let refreshes = 0;
  const onRefresh = () => {
    refreshes += 1;
  };
  const { rerender } = render(
    <TaoProvider locale={zhCN}>
      <QRCode type="svg" value="token" status="expired" onRefresh={onRefresh} />
    </TaoProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: '刷新' }));
  expect(refreshes).toBe(1);
  rerender(<QRCode type="svg" value="token" status="scanned" />);
  expect(screen.getByRole('status').textContent).toContain('Scanned');
  rerender(
    <QRCode
      type="svg"
      value="token"
      status="loading"
      onRefresh={onRefresh}
      statusRender={({ status, onRefresh: refresh }) => (
        <button type="button" onClick={refresh}>
          {status}
        </button>
      )}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'loading' }));
  expect(refreshes).toBe(2);
});
test('semantic callbacks see defaults and the ref resolves the native bordered root', () => {
  const ref = createRef<QRCodeRef>();
  const { rerender } = render(
    <QRCode
      ref={ref}
      type="svg"
      value="native"
      size={220}
      className="external"
      classNames={({ props }) => ({ root: `status-${props.status}` })}
      styles={{ root: { padding: 8 }, cover: { color: 'red' } }}
    />,
  );
  expect(ref.current!.nativeElement.className).toContain('status-active');
  expect(ref.current!.nativeElement.style.width).toBe('220px');
  expect(ref.current!.nativeElement.style.padding).toBe('8px');
  expect(ref.current!.nativeElement.getAttribute('data-bordered')).toBe('true');
  rerender(<QRCode ref={ref} type="svg" value="" />);
  expect(document.querySelector('[data-tao-qr-code]')).toBeNull();
  expect(ref.current).toBeNull();
  rerender(<QRCode ref={ref} type="svg" value="ref restored" />);
  expect(ref.current?.nativeElement).toHaveAttribute('data-tao-qr-code', '');
});

test('ARIA naming lives only on the QR image, not also on its wrapper', () => {
  const { container } = render(
    <>
      <p id="qr-hint">Scan with your camera</p>
      <QRCode
        value="tao-ui"
        aria-label="Open tao-ui"
        aria-describedby="qr-hint"
      />
    </>,
  );
  expect(container.querySelectorAll('[aria-label="Open tao-ui"]')).toHaveLength(
    1,
  );
  expect(
    container.querySelectorAll('[aria-describedby="qr-hint"]'),
  ).toHaveLength(1);
});

const sha16 = (text: string) =>
  createHash('sha256').update(text).digest('hex').slice(0, 16);

const darkModules = (d: string) =>
  (d.match(/h(\d+)/g) ?? []).reduce((sum, op) => sum + Number(op.slice(1)), 0);

// Golden matrices captured from the previous rc qrcode 2.0.0 engine (Nayuki encoder):
// [props, module count incl. margin, sha256(foreground path d) prefix].
const golden: [Partial<QRCodeProps>, number, string][] = [
  [{ value: 'tao-ui', errorLevel: 'M' }, 21, 'eec8f8ac920b4284'],
  [
    { value: 'tao-ui', errorLevel: 'L', boostLevel: false },
    21,
    '6c40fef36d28f27a',
  ],
  [{ value: '01234567890123456789', errorLevel: 'Q' }, 21, '73ad56d7cb5efd6a'],
  [{ value: 'HELLO WORLD $%*+-./:', errorLevel: 'H' }, 25, '14de00a0bb4d3210'],
  [{ value: '你好，tao-ui 🚀', errorLevel: 'M' }, 25, '2e2dbf4568645f0f'],
  [
    {
      value: ['https://', 'TAO-UI.DEV', '/12345678'],
      errorLevel: 'H',
      boostLevel: false,
    },
    29,
    'd65d8e781668ca12',
  ],
  [{ value: 'x'.repeat(600), errorLevel: 'L' }, 85, 'a1411870cd04f2ec'],
];

test('SVG matrices match the reference encoder across segment modes and levels', () => {
  for (const [props, cells, hash] of golden) {
    const { container, unmount } = render(
      <QRCode type="svg" value="" {...props} />,
    );
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe(`0 0 ${cells} ${cells}`);
    expect(svg.getAttribute('width')).toBe('160');
    const [bg, fg] = Array.from(svg.querySelectorAll('path'));
    expect(bg.getAttribute('d')).toBe(`M0,0 h${cells}v${cells}H0z`);
    expect(bg.getAttribute('fill')).toBe('transparent');
    expect(sha16(fg.getAttribute('d')!)).toBe(hash);
    unmount();
  }
});

test('SVG margin and icon excavation match the reference geometry', () => {
  const { container } = render(
    <QRCode
      type="svg"
      value="https://tao-ui.dev"
      errorLevel="H"
      marginSize={4}
      icon="/logo.svg"
      iconSize={{ width: 40, height: 30 }}
    />,
  );
  expect(container.querySelector('svg')!.getAttribute('viewBox')).toBe(
    '0 0 37 37',
  );
  expect(
    sha16(container.querySelector('path:last-of-type')!.getAttribute('d')!),
  ).toBe('0e79c3bf70dad92f');
  const image = container.querySelector('image')!;
  expect(image.getAttribute('width')).toBe('9.25');
  expect(image.getAttribute('height')).toBe('6.9375');
  expect(image.getAttribute('x')).toBe('13.875');
  expect(image.getAttribute('y')).toBe('15.03125');
  expect(image.getAttribute('preserveAspectRatio')).toBe('none');
  expect(image.getAttribute('crossorigin')).toBe('anonymous');
});

test('SVG renders a title element when provided', () => {
  const { container } = render(
    <QRCode type="svg" value="titled" title="Scan me" />,
  );
  expect(container.querySelector('svg > title')!.textContent).toBe('Scan me');
  expect(screen.getByRole('img', { name: 'Scan me' })).toBeTruthy();
});

test('canvas paints background then every dark module at device pixel ratio', () => {
  const calls: string[] = [];
  const fills: string[] = [];
  const ctx = {
    scale: (x: number, y: number) => calls.push(`scale ${x} ${y}`),
    fillRect: (x: number, y: number, w: number, h: number) =>
      calls.push(`rect ${x} ${y} ${w} ${h}`),
    fill: () => calls.push('fill'),
    drawImage: () => calls.push('image'),
    set fillStyle(value: string) {
      fills.push(value);
    },
    globalAlpha: 1,
  };
  const scope = globalThis as { Path2D?: unknown };
  const original = HTMLCanvasElement.prototype.getContext;
  const originalPath2D = scope.Path2D;
  const originalRatio = window.devicePixelRatio;
  HTMLCanvasElement.prototype.getContext = (() =>
    ctx) as unknown as typeof original;
  delete scope.Path2D;
  Object.defineProperty(window, 'devicePixelRatio', {
    configurable: true,
    value: 2,
  });
  try {
    const { container } = render(
      <QRCode
        value="tao-ui"
        size={100}
        color="#123456"
        bgColor="#fefefe"
        title="Canvas QR"
      />,
    );
    const canvas = container.querySelector('canvas')!;
    expect(canvas.getAttribute('role')).toBe('img');
    expect(canvas.getAttribute('aria-label')).toBe('Canvas QR');
    expect(canvas.width).toBe(200);
    expect(canvas.style.width).toBe('100px');
    // Every paint resets the canvas; assert on the last one.
    expect(fills.slice(-2)).toEqual(['#fefefe', '#123456']);
    const paint = calls.slice(calls.lastIndexOf(`scale ${200 / 21} ${200 / 21}`));
    expect(paint[1]).toBe('rect 0 0 21 21');
    const modules = paint.slice(2);
    const svg = render(<QRCode type="svg" value="tao-ui" />).container;
    expect(modules).toHaveLength(
      darkModules(svg.querySelector('path:last-of-type')!.getAttribute('d')!),
    );
    expect(modules.every((call) => call.endsWith(' 1 1'))).toBe(true);
    expect(modules).toContain('rect 0 0 1 1');
  } finally {
    HTMLCanvasElement.prototype.getContext = original;
    if (originalPath2D) scope.Path2D = originalPath2D;
    Object.defineProperty(window, 'devicePixelRatio', {
      configurable: true,
      value: originalRatio,
    });
  }
});
