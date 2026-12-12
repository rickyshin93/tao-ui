import { useCallback, useLayoutEffect, useRef } from 'react';
import { useCommittedRef } from './refs';

export function useNativeFormReset(
  getForm: () => HTMLFormElement | null | undefined,
  onReset: () => void,
) {
  const latest = useCommittedRef(onReset);
  const owner = useRef<HTMLFormElement | null>(null);
  const reset = useCallback(
    (event: Event) => {
      // A parent can cancel the reset later in the same event dispatch.
      queueMicrotask(() => {
        if (!event.defaultPrevented) latest.current();
      });
    },
    [latest],
  );
  useLayoutEffect(() => {
    const form = getForm() ?? null;
    if (form === owner.current) return;
    owner.current?.removeEventListener('reset', reset);
    form?.addEventListener('reset', reset);
    owner.current = form;
  });
  useLayoutEffect(
    () => () => {
      owner.current?.removeEventListener('reset', reset);
      owner.current = null;
    },
    [reset],
  );
}
