import { expect, test } from '@rstest/core';
import { Color } from '../../src/components/color-picker/color';

test.each([
  ['#f00', '#ff0000'],
  ['f00', '#ff0000'],
  ['#f008', '#ff000088'],
  ['#1677FF', '#1677ff'],
  ['1677ff80', '#1677ff80'],
  ['rgb(22, 119, 255)', '#1677ff'],
  ['rgba(22,119,255,0.5)', '#1677ff80'],
  ['rgb(22 119 255 / 50%)', '#1677ff80'],
  ['rgb(100%, 0%, 0%)', '#ff0000'],
  ['hsl(0, 100%, 50%)', '#ff0000'],
  ['hsla(120, 100%, 25%, 0.5)', '#00800080'],
  ['hsb(240, 100%, 100%)', '#0000ff'],
  ['hsv(60, 100, 100)', '#ffff00'],
  ['hsba(0, 0%, 100%, 0.5)', '#ffffff80'],
  ['red', '#ff0000'],
  ['RebeccaPurple', '#663399'],
  ['  #abc  ', '#aabbcc'],
])('parses %s', (input, hex) => {
  expect(new Color(input).toHexString()).toBe(hex);
});

test('parses RGB, HSB and HSL objects', () => {
  expect(new Color({ r: 255, g: 0, b: 0 }).toHexString()).toBe('#ff0000');
  expect(new Color({ r: '0', g: '128', b: '0', a: 0.5 }).toHex()).toBe(
    '00800080',
  );
  expect(new Color({ h: 240, s: 1, b: 1 }).toHexString()).toBe('#0000ff');
  expect(new Color({ h: 0, s: 0, b: 1, a: 0 }).toHexString()).toBe('#ffffff00');
  expect(
    new Color({ h: 120, s: 1, l: 0.5 } as unknown as string).toHexString(),
  ).toBe('#00ff00');
});

test('formats RGB, HSB and hex strings', () => {
  const opaque = new Color('#1677ff');
  expect(opaque.toHex()).toBe('1677ff');
  expect(opaque.toRgb()).toEqual({ r: 22, g: 119, b: 255, a: 1 });
  expect(opaque.toRgbString()).toBe('rgb(22,119,255)');
  expect(opaque.toHsbString()).toBe('hsb(215, 91%, 100%)');
  const hsb = opaque.toHsb();
  expect(hsb.h).toBeCloseTo(215.02, 2);
  expect(hsb.s).toBeCloseTo(0.9137, 3);
  expect(hsb.b).toBe(1);
  expect(hsb.a).toBe(1);
  const translucent = new Color('rgba(22,119,255,0.5)');
  expect(translucent.toRgbString()).toBe('rgba(22,119,255,0.5)');
  expect(translucent.toHsbString()).toBe('hsba(215, 91%, 100%, 0.50)');
  expect(new Color('#ff000000').toHsbString()).toBe('hsba(0, 100%, 100%, 0)');
});

test.each(['#000000', '#ffffff', '#1677ff', '#ff4d4f', '#52c41a', '#13c2c280'])(
  '%s survives HSB and RGB round trips',
  (hex) => {
    const color = new Color(hex);
    expect(new Color(color.toHsb()).toHexString()).toBe(hex);
    expect(new Color(color.toRgb()).toHexString()).toBe(hex);
    expect(new Color(color.toRgbString()).toHexString()).toBe(hex);
    expect(new Color(color.toHexString()).equals(color)).toBe(true);
  },
);

test('HSB input keeps hue and saturation that RGB cannot represent', () => {
  const white = new Color({ h: 120, s: 0, b: 1, a: 1 });
  expect(white.toHexString()).toBe('#ffffff');
  expect(white.toHsb().h).toBe(120);
  const black = new Color({ h: 200, s: 0.5, b: 0, a: 1 });
  expect(black.toHsb()).toMatchObject({ h: 200, s: 0.5, b: 0 });
  expect(new Color(black).toHsb()).toMatchObject({ h: 200, s: 0.5, b: 0 });
  expect(new Color({ h: 360, s: 1, b: 1 }).toHsb().h).toBe(0);
});

test('unknown strings fall back to opaque black and empty values clear', () => {
  expect(new Color('not-a-color').toHexString()).toBe('#000000');
  expect(new Color(null).cleared).toBe(true);
  expect(new Color('').cleared).toBe(true);
  expect(new Color('#fff').cleared).toBe(false);
});

test('transparent and cleared colors have zero alpha', () => {
  expect(new Color('transparent').toHexString()).toBe('#00000000');
  expect(new Color(null).toRgb().a).toBe(0);
});

test('gradients clone stops, compare by value and render CSS', () => {
  const gradient = new Color([
    { color: '#ff0000', percent: 0 },
    { color: new Color('#0000ff80'), percent: 100 },
  ]);
  expect(gradient.isGradient()).toBe(true);
  expect(gradient.toHexString()).toBe('#ff0000');
  expect(gradient.toCssString()).toBe(
    'linear-gradient(90deg, rgb(255,0,0) 0%, rgba(0,0,255,0.5019607843137255) 100%)',
  );
  const copy = new Color(gradient);
  expect(copy.equals(gradient)).toBe(true);
  expect(copy.getColors()[0].color).not.toBe(gradient.getColors()[0].color);
  expect(
    gradient.equals(
      new Color([
        { color: '#ff0000', percent: 0 },
        { color: '#0000ff', percent: 100 },
      ]),
    ),
  ).toBe(false);
  expect(new Color([]).cleared).toBe(true);
  expect(new Color([]).isGradient()).toBe(false);
  expect(new Color('#fff').equals(null)).toBe(false);
  expect(new Color('#fff').getColors()).toEqual([
    { color: expect.any(Color), percent: 0 },
  ]);
});

test('numeric zero represents opaque black', () => {
  const black = new Color(0);
  expect(black.cleared).toBe(false);
  expect(black.toHexString()).toBe('#000000');
});

test.each([
  ['#12345', '#000000'],
  ['#1234567', '#000000'],
  ['rgb(-10 50 255 / -0.1)', '#0032ff00'],
  ['hsl(-120deg 100% 50%)', '#0000ff'],
  ['hsl(0.5turn 100% 50%)', '#00ffff'],
  ['hsl(200grad 100% 50%)', '#00ffff'],
  ['hsl(3.141592653589793rad 100% 50%)', '#00ffff'],
  ['rgb(1e2 0 0)', '#640000'],
])('parses color channel boundaries for %s', (input, expected) => {
  expect(new Color(input).toHexString()).toBe(expected);
});

test('RGB and HSB channel objects accept percentages like their string forms', () => {
  expect(new Color({ r: '50%', g: '100%', b: '0%' }).toHexString()).toBe(
    '#80ff00',
  );
  expect(new Color({ h: 120, s: '100%', b: '50%' }).toHexString()).toBe(
    '#008000',
  );
});
