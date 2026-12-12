import type { Key } from 'react';

// React stringifies keys, while Map and Set distinguish 1 from '1'.
export function typedKey(key: Key) {
  return `${typeof key}:${key}`;
}
