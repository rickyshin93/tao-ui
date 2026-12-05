import type { IconProps } from './types.js';

const nonBlank = (value?: string) => value?.trim() ? value : undefined;

/** Pure and hook-free: no global counter, generated ID, or hydration-dependent state. */
export function resolveIconProps({ size = 24, width = size, height = size, title, titleId, children, ...props }: IconProps) {
  const labelledBy = nonBlank(props['aria-labelledby']);
  const label = nonBlank(props['aria-label']);
  const resolvedTitle = nonBlank(title);
  const resolvedTitleId = nonBlank(titleId);
  const hasName = Boolean(resolvedTitle || label || labelledBy);
  const hidden = props['aria-hidden'] ?? !hasName;

  return {
    title: resolvedTitle,
    titleId: resolvedTitleId,
    children,
    svgProps: {
      xmlns: 'http://www.w3.org/2000/svg',
      width,
      height,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.8,
      strokeLinecap: 'round' as const,
      strokeLinejoin: 'round' as const,
      focusable: 'false' as const,
      ...props,
      'aria-hidden': hidden ? hidden : props['aria-hidden'],
      role: props.role ?? (hasName && hidden !== true && hidden !== 'true' ? 'img' : undefined),
      'aria-labelledby': labelledBy ?? (resolvedTitle && resolvedTitleId && !label ? resolvedTitleId : undefined),
      'aria-label': label ?? (resolvedTitle && !labelledBy && !resolvedTitleId ? resolvedTitle : undefined),
    },
  };
}
