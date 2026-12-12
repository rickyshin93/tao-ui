export interface RGB {
  r: number | string;
  g: number | string;
  b: number | string;
}
export interface RGBA extends RGB {
  a: number;
}
export interface HSB {
  h: number | string;
  s: number | string;
  b: number | string;
}
export interface HSBA extends HSB {
  a: number;
}
export type ColorGenInput<T = Color> =
  | string
  | number
  | RGB
  | RGBA
  | HSB
  | HSBA
  | T;
export type ColorFormatType = 'hex' | 'rgb' | 'hsb';
export type ModeType = 'single' | 'gradient';
export type LineGradientType = { color: string | Color; percent: number }[];
export type ColorValueType = string | Color | null | LineGradientType;
export type GradientColor = { color: Color; percent: number }[];

type Rgba = { r: number; g: number; b: number; a: number };
type Hsva = { h: number; s: number; v: number; a: number };
type Channels = { rgb: Rgba; hsv: Hsva };

// CSS named colors, values are base-36 encoded 0xRRGGBB.
const NAMED: Record<string, string> = Object.fromEntries(
  [
    'aliceblue:9ehhb antiquewhite:9sgk7 aqua:1ekf aquamarine:4zsno',
    'azure:9eiv3 beige:9lhp8 bisque:9zg04 black:0 blanchedalmond:9zhe5',
    'blue:73 blueviolet:5e31e brown:6g016 burlywood:8ouiv cadetblue:3qba8',
    'chartreuse:4zshs chocolate:87k0u coral:9yvyo cornflowerblue:3xael',
    'cornsilk:9zjz0 crimson:8l4xo cyan:1ekf darkblue:3v darkcyan:rkb',
    'darkgoldenrod:776yz darkgray:6mbhl darkgreen:jr4 darkgrey:6mbhl',
    'darkkhaki:7ehkb darkmagenta:5f91n darkolivegreen:3bzfz darkorange:9yygw',
    'darkorchid:5z6x8 darkred:5f8xs darksalmon:9441m darkseagreen:5lwgf',
    'darkslateblue:2th1n darkslategray:1ugcv darkslategrey:1ugcv',
    'darkturquoise:14up darkviolet:5rw7n deeppink:9yavn deepskyblue:11xb',
    'dimgray:442g9 dimgrey:442g9 dodgerblue:16xof firebrick:6y7tu',
    'floralwhite:9zkds forestgreen:1cisi fuchsia:9y70f gainsboro:8m8kc',
    'ghostwhite:9pq0v goldenrod:8j4f4 gold:9zda8 gray:50i2o green:pa8',
    'greenyellow:6senj grey:50i2o honeydew:9eiuo hotpink:9yrp0',
    'indianred:80gnw indigo:2xcoy ivory:9zldc khaki:9edu4',
    'lavenderblush:9ziet lavender:90c8q lawngreen:4vk74 lemonchiffon:9zkct',
    'lightblue:6s73a lightcoral:9dtog lightcyan:8s1rz',
    'lightgoldenrodyellow:9sjiq lightgray:89jo3 lightgreen:5nkwg',
    'lightgrey:89jo3 lightpink:9z6wx lightsalmon:9z2ii lightseagreen:19xgq',
    'lightskyblue:5arju lightslategray:4nwk9 lightslategrey:4nwk9',
    'lightsteelblue:6wau6 lightyellow:9zlcw lime:1edc limegreen:1zcxe',
    'linen:9shk6 magenta:9y70f maroon:4zsow mediumaquamarine:40eju',
    'mediumblue:5p mediumorchid:79qkz mediumpurple:5r3rv',
    'mediumseagreen:2d9ip mediumslateblue:4tcku mediumspringgreen:1di2',
    'mediumturquoise:2uabw mediumvioletred:7rn9h midnightblue:z980',
    'mintcream:9ljp6 mistyrose:9zg0x moccasin:9zfzp navajowhite:9zest',
    'navy:3k oldlace:9wq92 olive:50hz4 olivedrab:472ub orange:9z3eo',
    'orangered:9ykg0 orchid:8iu3a palegoldenrod:9bl4a palegreen:5yw0o',
    'paleturquoise:6v4ku palevioletred:8k8lv papayawhip:9zi6t',
    'peachpuff:9ze0p peru:80oqn pink:9z8wb plum:8nba5 powderblue:6wgdi',
    'purple:4zssg rebeccapurple:3zk49 red:9y6tc rosybrown:7cv4f',
    'royalblue:2jvtt saddlebrown:5fmkz salmon:9rvci sandybrown:9jn1c',
    'seagreen:1tdnb seashell:9zje6 sienna:6973h silver:7ir40 skyblue:5arjf',
    'slateblue:45e4t slategray:4e100 slategrey:4e100 snow:9zke2',
    'springgreen:1egv steelblue:2r1kk tan:87yx8 teal:pds thistle:8ggk8',
    'tomato:9yqfb turquoise:2j4r4 violet:9b10u wheat:9ld4j white:9zldr',
    'whitesmoke:9lhpx yellow:9zl6o yellowgreen:61fzm',
  ]
    .join(' ')
    .split(' ')
    .map((entry) => entry.split(':')),
);

const clamp = (value: number, max: number) =>
  Math.min(max, Math.max(0, Number.isFinite(value) ? value : 0));
const num = (value: unknown, scale = 1) =>
  typeof value === 'string' && value.endsWith('%')
    ? (Number(value.slice(0, -1)) / 100) * scale
    : Number(value) || 0;
const alphaOf = (value: unknown) => (value === undefined ? 1 : num(value));

function fromRgb(r: number, g: number, b: number, a: number): Channels {
  const rgb = {
    r: Math.round(clamp(r, 255)),
    g: Math.round(clamp(g, 255)),
    b: Math.round(clamp(b, 255)),
    a: clamp(a, 1),
  };
  const max = Math.max(rgb.r, rgb.g, rgb.b);
  const delta = max - Math.min(rgb.r, rgb.g, rgb.b);
  let h = 0;
  if (delta)
    h =
      60 *
      (max === rgb.r
        ? (rgb.g - rgb.b) / delta + (rgb.g < rgb.b ? 6 : 0)
        : max === rgb.g
          ? (rgb.b - rgb.r) / delta + 2
          : (rgb.r - rgb.g) / delta + 4);
  return { rgb, hsv: { h, s: max ? delta / max : 0, v: max / 255, a: rgb.a } };
}

function fromHsv(h: number, s: number, v: number, a: number): Channels {
  const hsv = {
    h: (((Number.isFinite(h) ? h : 0) % 360) + 360) % 360,
    s: clamp(s, 1),
    v: clamp(v, 1),
    a: clamp(a, 1),
  };
  const channel = (n: number) => {
    const k = (n + hsv.h / 60) % 6;
    return Math.round(
      (hsv.v - hsv.v * hsv.s * Math.max(0, Math.min(k, 4 - k, 1))) * 255,
    );
  };
  return {
    rgb: { r: channel(5), g: channel(3), b: channel(1), a: hsv.a },
    hsv,
  };
}

function fromHsl(h: number, s: number, l: number, a: number) {
  const lightness = clamp(l, 1);
  const v = lightness + clamp(s, 1) * Math.min(lightness, 1 - lightness);
  return fromHsv(h, v ? 2 * (1 - lightness / v) : 0, v, a);
}

function fromHex(hex: string) {
  const short = hex.length < 6;
  const pair = (index: number) =>
    Number.parseInt(
      short ? hex[index] + hex[index] : hex.slice(index * 2, index * 2 + 2),
      16,
    );
  const hasAlpha = hex.length === 4 || hex.length === 8;
  return fromRgb(pair(0), pair(1), pair(2), hasAlpha ? pair(3) / 255 : 1);
}

function parseString(input: string): Channels {
  const text = input.trim().toLowerCase();
  if (/^#?(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.test(text))
    return fromHex(text.replace('#', ''));
  if (text === 'transparent') return fromRgb(0, 0, 0, 0);
  if (NAMED[text])
    return fromHex(
      Number.parseInt(NAMED[text], 36).toString(16).padStart(6, '0'),
    );
  const match = /^(rgb|hsl|hsb|hsv)a?\(([^)]*)\)$/.exec(text);
  if (!match) return fromRgb(0, 0, 0, 1);
  const [x, y, z, alpha] = match[2].trim().split(/[\s,/]+/);
  const a = alphaOf(alpha);
  if (match[1] === 'rgb')
    return fromRgb(num(x, 255), num(y, 255), num(z, 255), a);
  const degrees = x.endsWith('turn')
    ? 360
    : x.endsWith('grad')
      ? 0.9
      : x.endsWith('rad')
        ? 180 / Math.PI
        : 1;
  const convert = match[1] === 'hsl' ? fromHsl : fromHsv;
  return convert(
    Number.parseFloat(x) * degrees,
    Number.parseFloat(y) / 100,
    Number.parseFloat(z) / 100,
    a,
  );
}

function parse(input: unknown): Channels {
  if (typeof input === 'string') return parseString(input);
  if (typeof input === 'number')
    return fromRgb((input >> 16) & 255, (input >> 8) & 255, input & 255, 1);
  const value = (input ?? {}) as Record<string, unknown>;
  const has = (keys: string) => [...keys].every((key) => key in value);
  const a = alphaOf(value.a);
  if (has('rgb'))
    return fromRgb(num(value.r, 255), num(value.g, 255), num(value.b, 255), a);
  if (has('hsl')) return fromHsl(num(value.h), num(value.s), num(value.l), a);
  if (has('hsb')) return fromHsv(num(value.h), num(value.s), num(value.b), a);
  if (has('hsv')) return fromHsv(num(value.h), num(value.s), num(value.v), a);
  return fromRgb(0, 0, 0, 1);
}

const hex2 = (value: number) => value.toString(16).padStart(2, '0');

export class Color {
  private rgb: Rgba;
  private hsv: Hsva;
  private stops?: GradientColor;
  cleared: boolean;

  constructor(value: ColorGenInput<Color> | LineGradientType | null = '') {
    let base: Channels;
    if (value instanceof Color) {
      base = { rgb: value.rgb, hsv: value.hsv };
      this.stops = value.stops?.map((stop) => ({
        percent: stop.percent,
        color: new Color(stop.color),
      }));
      this.cleared = value.cleared;
    } else if (Array.isArray(value)) {
      this.stops = value.length
        ? value.map((stop) => ({
            percent: stop.percent,
            color: new Color(stop.color),
          }))
        : undefined;
      const first = this.stops?.[0].color;
      base = first ? { rgb: first.rgb, hsv: first.hsv } : parse('transparent');
      this.cleared = value.length === 0;
    } else {
      this.cleared = value == null || value === '';
      base = parse(this.cleared ? 'transparent' : value);
    }
    this.rgb = { ...base.rgb };
    this.hsv = { ...base.hsv };
  }
  toHsb() {
    const { h, s, v, a } = this.hsv;
    return { h, s, b: v, a };
  }
  toHsbString() {
    const { h, s, v, a } = this.hsv;
    const body = `${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(v * 100)}%`;
    return a === 1
      ? `hsb(${body})`
      : `hsba(${body}, ${a.toFixed(a === 0 ? 0 : 2)})`;
  }
  toHex() {
    const { r, g, b, a } = this.rgb;
    return `${hex2(r)}${hex2(g)}${hex2(b)}${a < 1 ? hex2(Math.round(a * 255)) : ''}`;
  }
  toHexString() {
    return `#${this.toHex()}`;
  }
  toRgb() {
    return { ...this.rgb };
  }
  toRgbString() {
    const { r, g, b, a } = this.rgb;
    return a === 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
  }
  isGradient() {
    return !!this.stops && !this.cleared;
  }
  getColors(): GradientColor {
    return this.stops ?? [{ color: this, percent: 0 }];
  }
  toCssString() {
    return this.stops
      ? `linear-gradient(90deg, ${this.stops.map((stop) => `${stop.color.toRgbString()} ${stop.percent}%`).join(', ')})`
      : this.toRgbString();
  }
  equals(other: Color | null): boolean {
    if (!other || this.isGradient() !== other.isGradient()) return false;
    if (!this.isGradient()) return this.toHexString() === other.toHexString();
    const right = other.getColors();
    return (
      this.getColors().length === right.length &&
      this.getColors().every(
        (stop, index) =>
          stop.percent === right[index].percent &&
          stop.color.equals(right[index].color),
      )
    );
  }
}
export { Color as AggregationColor };
