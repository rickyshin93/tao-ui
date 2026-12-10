import type { ReactNode } from 'react';

/** Build option elements when the portal mounts its menu, including during exit. */
export function PopupMenu({ render }: { render: () => ReactNode }) {
  return render();
}
