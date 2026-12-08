import type { Store } from './form-types';
import { cloneStore } from './path-utils';

/**
 * Each invocation owns its argument. Defer copying a top-level value until
 * the selector reads it, so sibling selectors cannot mutate one another.
 */
export function selectorValues(
  source: { values: Store; keys: Set<string> },
  reads: Set<string>,
): Store {
  const values: Store = {};
  for (const key of source.keys) {
    const write = (value: unknown) => {
      Object.defineProperty(values, key, {
        configurable: true,
        enumerable: true,
        writable: true,
        value,
      });
    };
    Object.defineProperty(values, key, {
      configurable: true,
      enumerable: true,
      get() {
        reads.add(key);
        const value = cloneStore(source.values[key]);
        write(value);
        return value;
      },
      set: write,
    });
  }
  return values;
}
