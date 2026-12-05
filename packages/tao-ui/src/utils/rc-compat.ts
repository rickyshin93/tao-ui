import {
  type DependencyList,
  type EffectCallback,
  Fragment,
  isValidElement,
  type ReactNode,
  type Ref,
  useEffect,
  useLayoutEffect,
  version,
} from 'react';

const canUseDom =
  typeof window !== 'undefined' && typeof document !== 'undefined';

const REACT_MAJOR = Number(version?.split('.')[0]) || 18;

/** SSR-safe useLayoutEffect (falls back to useEffect during server rendering). */
export const useIsomorphicLayoutEffect: (
  effect: EffectCallback,
  deps?: DependencyList,
) => void = canUseDom ? useLayoutEffect : useEffect;

/** True for any ReactNode that actually produces rendered output (keeps 0, rejects ""). */
export function isReactRenderable(node: ReactNode): boolean {
  if (
    node === null ||
    node === undefined ||
    typeof node === 'boolean' ||
    node === ''
  ) {
    return false;
  }
  if (Array.isArray(node)) return node.some(isReactRenderable);
  return true;
}

/** Deep structural equality for plain values, arrays, Dates, and plain objects. */
export function isEqual(a: unknown, b: unknown, shallow = false): boolean {
  if (Object.is(a, b)) return true;
  if (
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    a === null ||
    b === null
  ) {
    return false;
  }
  if (a instanceof Date && b instanceof Date) {
    return a.getTime() === b.getTime();
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    return a.every((item, i) =>
      shallow ? Object.is(item, b[i]) : isEqual(item, b[i]),
    );
  }
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  const objA = a as Record<string, unknown>;
  const objB = b as Record<string, unknown>;
  return keysA.every(
    (key) =>
      Object.hasOwn(objB, key) &&
      (shallow
        ? Object.is(objA[key], objB[key])
        : isEqual(objA[key], objB[key])),
  );
}

/** Extract the attached ref from a React element (compatible with React 18 & 19). */
export function getNodeRef<T = unknown>(node: ReactNode): Ref<T> | null {
  if (!isValidElement(node) || node.type === Fragment) return null;
  const props = node.props as Record<string, unknown> | null;
  if (props && Object.prototype.propertyIsEnumerable.call(props, 'ref')) {
    return (props.ref as Ref<T>) ?? null;
  }
  return ((node as { ref?: Ref<T> }).ref as Ref<T>) ?? null;
}

/** True when a React element can safely receive a ref (React 18 & 19). */
export function supportNodeRef(node: ReactNode): boolean {
  if (!isValidElement(node) || node.type === Fragment) return false;
  if (REACT_MAJOR >= 19) return true;
  const raw = node.type as unknown;
  const type =
    raw &&
    typeof raw === 'object' &&
    'type' in raw &&
    (raw as { type?: unknown }).type
      ? (raw as { type: unknown }).type
      : raw;
  if (
    typeof type === 'function' &&
    !(type as { prototype?: { render?: unknown } }).prototype?.render
  ) {
    return false;
  }
  return true;
}

/** Resolve an HTMLElement/SVGElement from a DOM node or `{ nativeElement }` ref handle. */
export function getDOM(node: unknown): HTMLElement | SVGElement | null {
  if (!node) return null;
  if (typeof node === 'object' && 'nativeElement' in node) {
    const inner = (node as { nativeElement?: unknown }).nativeElement;
    if (inner instanceof HTMLElement || inner instanceof SVGElement) {
      return inner;
    }
  }
  if (node instanceof HTMLElement || node instanceof SVGElement) return node;
  return null;
}
