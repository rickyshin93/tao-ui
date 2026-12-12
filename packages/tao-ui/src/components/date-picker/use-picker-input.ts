import { useState } from 'react';

/** Discard the draft before the panel can interpret a previous value as a new edit. */
export function usePickerInput(display: string, disabled: boolean) {
  const [previous, setPrevious] = useState(display);
  const [text, setText] = useState(display);
  if (previous !== display || (disabled && text !== display)) {
    setPrevious(display);
    setText(display);
  }
  return [text, setText] as const;
}
