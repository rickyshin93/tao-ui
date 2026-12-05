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

/** Resolve DOM inheritance at a component's source, before it creates portals. */
export function useTaoDirection(
  explicit?: TaoDirection | 'auto',
  source: 'parent' | 'self' = 'parent',
) {
  const { direction: contextDirection } = useContext(TaoConfigContext);
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [inherited, setInherited] = useState<TaoDirection>();
  useLayoutEffect(() => {
    if ((explicit && explicit !== 'auto') || !element) return;
    // Components writing their resolved dir read the parent to avoid feedback.
    // External triggers and dir="auto" must resolve from their own DOM instead.
    const target =
      source === 'self' || explicit === 'auto'
        ? element
        : getComposedParent(element);
    if (!target) return;
    const update = () => {
      let resolved: TaoDirection | undefined;
      for (
        let ancestor: Element | null = target;
        ancestor;
        ancestor = getComposedParent(ancestor)
      ) {
        const inlineDir = (ancestor as HTMLElement).style?.direction;
        if (inlineDir === 'rtl' || inlineDir === 'ltr') {
          resolved = inlineDir;
          break;
        }
        const attrDir = ancestor.getAttribute('dir');
        if (attrDir === 'rtl' || attrDir === 'ltr') {
          resolved = attrDir;
          break;
        }
      }
      const computed = getComputedStyle(target).direction;
      const value =
        resolved ?? (computed === 'rtl' ? 'rtl' : (contextDirection ?? 'ltr'));
      setInherited(value === 'rtl' ? 'rtl' : 'ltr');
      for (
        let ancestor: Element | null = target;
        ancestor;
        ancestor = getComposedParent(ancestor)
      ) {
        const auto = ancestor.getAttribute('dir') === 'auto';
        observer.observe(ancestor, {
          attributes: true,
          attributeFilter: ['dir', 'style', 'class'],
          childList: auto,
          characterData: auto,
          subtree: auto,
        });
      }
    };
    const observer = new MutationObserver(update);
    update();
    return () => observer.disconnect();
  }, [element, explicit, contextDirection, source]);
  return [
    (explicit === 'auto' ? undefined : explicit) ??
      inherited ??
      contextDirection ??
      'ltr',
    setElement,
  ] as const;
}
