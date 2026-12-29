import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import { enUS } from '../locales/en-US';
import type { TaoLocale } from '../locales/types';
import '../theme/theme.css';
import { getComposedParent } from '../utils/composed-parent';
import type { ResolvedTaoLocale } from './merge-locale';

export type TaoThemeMode = 'light' | 'dark';
export type TaoSize = 'small' | 'medium' | 'large';
export type TaoVariant = 'outlined' | 'filled' | 'borderless';
export type TaoStatus = 'error' | 'warning';
export type TaoDirection = 'ltr' | 'rtl';

export interface TaoConfig {
  direction?: TaoDirection;
  locale: TaoLocale;
  size: TaoSize;
  disabled: boolean;
  variant: TaoVariant;
  /** Resolved 明暗模式，portal 浮层用它重建 data-tao-theme。 */
  mode: TaoThemeMode;
  /** Resolved 紧凑密度，portal 浮层用它重建 data-tao-density。 */
  compact: boolean;
}

export interface TaoConfigContextValue extends TaoConfig {
  locale: ResolvedTaoLocale;
  /**
   * Merged CSS custom-property overrides from this provider and all ancestors.
   * Carried through context so portaled layers (Modal/Drawer/Select dropdown…)
   * — which render outside the provider's DOM subtree — can re-apply the theme.
   */
  tokenStyle: Record<string, string>;
  /** Caller-provided tokens, excluding generated defaults used to isolate a scope. */
  tokenOverrides: Record<string, string>;
}

export const TaoConfigContext = createContext<TaoConfigContextValue>({
  size: 'medium',
  disabled: false,
  variant: 'outlined',
  mode: 'light',
  compact: false,
  tokenStyle: {},
  tokenOverrides: {},
  locale: enUS,
});

export function useTaoConfig(): TaoConfig & { locale: ResolvedTaoLocale } {
  const { size, disabled, variant, mode, compact, locale, direction } =
    useContext(TaoConfigContext);
  return useMemo(
    () => ({ size, disabled, variant, mode, compact, locale, direction }),
    [size, disabled, variant, mode, compact, locale, direction],
  );
}

/** Internal component access for token propagation through third-party portals. */
export function useTaoInternalConfig(): TaoConfigContextValue {
  return useContext(TaoConfigContext);
}

type DirectionListener = (direction: TaoDirection | undefined) => void;
const directionSources = new WeakMap<
  Element,
  ReturnType<typeof watchDirection>
>();

function readDirection(target: Element): TaoDirection | undefined {
  for (
    let node: Element | null = target;
    node;
    node = getComposedParent(node)
  ) {
    const inline = (node as HTMLElement).style?.direction;
    if (inline === 'rtl' || inline === 'ltr') return inline;
    const dir = node.getAttribute('dir')?.toLowerCase();
    if (dir === 'rtl' || dir === 'ltr') return dir;
    if (dir === 'auto')
      return getComputedStyle(node).direction === 'rtl' ? 'rtl' : 'ltr';
  }
  // Leave the provider fallback to each subscriber, including across portals.
  return getComputedStyle(target).direction === 'rtl' ? 'rtl' : undefined;
}

function watchDirection(target: Element) {
  const listeners = new Set<DirectionListener>();
  let direction = readDirection(target);
  const observer = new MutationObserver((records) => {
    // Only dir="auto" depends on descendant text.
    if (records.some((record) => record.attributeName === 'dir')) {
      observer.disconnect();
      observeAncestors();
    }
    const next = readDirection(target);
    if (next === direction) return;
    direction = next;
    for (const listener of listeners) listener(next);
  });
  function observeAncestors() {
    for (
      let node: Element | null = target;
      node;
      node = getComposedParent(node)
    ) {
      const auto = node.getAttribute('dir')?.toLowerCase() === 'auto';
      observer.observe(node, {
        attributes: true,
        attributeFilter: ['dir', 'style', 'class'],
        childList: auto,
        characterData: auto,
        subtree: auto,
      });
    }
  }
  observeAncestors();
  return (listener: DirectionListener) => {
    listeners.add(listener);
    listener(direction);
    return () => {
      listeners.delete(listener);
      if (listeners.size) return;
      observer.disconnect();
      directionSources.delete(target);
    };
  };
}

/** Resolve DOM inheritance at a component's source, before it creates portals. */
export function useTaoDirection(
  explicit?: TaoDirection | 'auto',
  source: 'parent' | 'self' = 'parent',
) {
  const { direction: contextDirection } = useContext(TaoConfigContext);
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [inherited, setInherited] = useState<TaoDirection>();
  useLayoutEffect(() => {
    if (!element || (explicit && explicit !== 'auto')) return;
    // Components writing their resolved dir read the parent to avoid feedback.
    const target =
      source === 'self' || explicit === 'auto'
        ? element
        : getComposedParent(element);
    if (!target) return;
    let subscribe = directionSources.get(target);
    if (!subscribe) {
      subscribe = watchDirection(target);
      directionSources.set(target, subscribe);
    }
    return subscribe(setInherited);
  }, [element, explicit, source]);
  return [
    (explicit === 'auto' ? undefined : explicit) ??
      inherited ??
      contextDirection ??
      'ltr',
    setElement,
  ] as const;
}
