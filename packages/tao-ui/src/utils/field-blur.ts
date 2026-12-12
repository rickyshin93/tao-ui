import type { FocusEvent, FocusEventHandler } from 'react';

/** A trigger and its portalled popup form one focus boundary. */
export function fieldBlur(
  onBlur: FocusEventHandler<HTMLElement> | undefined,
  other: () => HTMLElement | null | undefined,
) {
  if (!onBlur) return;
  return (event: FocusEvent<HTMLElement>) => {
    const next = event.relatedTarget;
    if (
      next instanceof Node &&
      (event.currentTarget.contains(next) || other()?.contains(next))
    )
      return;
    onBlur(event);
  };
}
