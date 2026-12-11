export interface HomeSeed {
  id: string;
  zh: string;
  en: string;
  light: string;
  dark: string;
}

// Calibrated to meet >= 5:1 contrast against both light canvas and dark surfaces.
export const homeSeeds: HomeSeed[] = [
  {
    id: 'ink',
    zh: '墨',
    en: 'Ink',
    light: 'oklch(0.205 0.01 70)',
    dark: 'oklch(0.92 0.006 70)',
  },
  {
    id: 'cobalt',
    zh: '钴蓝',
    en: 'Cobalt',
    light: 'oklch(0.45 0.2 260)',
    dark: 'oklch(0.75 0.14 258)',
  },
  {
    id: 'pine',
    zh: '松绿',
    en: 'Pine',
    light: 'oklch(0.43 0.12 155)',
    dark: 'oklch(0.78 0.13 155)',
  },
  {
    id: 'cinnabar',
    zh: '朱砂',
    en: 'Cinnabar',
    light: 'oklch(0.47 0.18 25)',
    dark: 'oklch(0.76 0.15 26)',
  },
  {
    id: 'ochre',
    zh: '赭石',
    en: 'Ochre',
    light: 'oklch(0.46 0.13 55)',
    dark: 'oklch(0.8 0.13 62)',
  },
];
