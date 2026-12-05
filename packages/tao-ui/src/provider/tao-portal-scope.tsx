import { Slot } from '@radix-ui/react-slot';
import {
  type CSSProperties,
  type ForwardedRef,
  forwardRef,
  type ReactNode,
  useMemo,
} from 'react';
import {
  TaoConfigContext,
  type TaoDirection,
  useTaoInternalConfig,
} from './tao-context';

/**
 * Re-establishes the theme token scope inside a portal. Floating components
 * portal their popup to document.body, escaping the `[data-tao-provider]`
 * element that carries custom token overrides; wrapping the portal content in
 * this component re-applies those overrides so colors/sizes stay consistent.
 */
export const TaoPortalScope = forwardRef<
  HTMLElement,
  {
    children: ReactNode;
    style?: CSSProperties;
    asChild?: boolean;
    direction?: TaoDirection;
  }
>(function TaoPortalScope(
  { children, style, asChild, direction: directionProp },
  ref,
) {
  const config = useTaoInternalConfig();
  const { tokenStyle, mode, compact } = config;
  const direction = directionProp ?? config.direction;
  const portalConfig = useMemo(
    () => ({ ...config, direction }),
    [config, direction],
  );
  const themeAttr = mode === 'light' ? undefined : { 'data-tao-theme': mode };
  const densityAttr = compact ? { 'data-tao-density': 'compact' } : undefined;
  if (asChild) {
    return (
      <TaoConfigContext.Provider value={portalConfig}>
        <Slot
          ref={ref}
          dir={direction}
          data-tao-provider=""
          {...themeAttr}
          {...densityAttr}
          style={{ ...tokenStyle, ...style }}
        >
          {children}
        </Slot>
      </TaoConfigContext.Provider>
    );
  }
  return (
    <TaoConfigContext.Provider value={portalConfig}>
      <div
        ref={ref as ForwardedRef<HTMLDivElement>}
        dir={direction}
        data-tao-provider=""
        {...themeAttr}
        {...densityAttr}
        style={{ display: 'contents', ...tokenStyle, ...style }}
      >
        {children}
      </div>
    </TaoConfigContext.Provider>
  );
});
