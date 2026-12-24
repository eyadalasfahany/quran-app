import { useEffect, useState } from 'react';
import { create } from 'zustand';

/** Longer than iOS takes to remove a modal, the player or a sheet, and than a push or pop. */
export const MODAL_SETTLE_MS = 700;

/** How many sheets, dialogs and players are over the app now, whether a `Modal` or a route. */
const useOpenModals = create<{ count: number }>(() => ({ count: 0 }));

/** Counts the caller as open while `open` is true and it is mounted. */
export function useModalPresence(open: boolean): void {
  useEffect(() => {
    if (!open) {
      return undefined;
    }
    useOpenModals.setState(({ count }) => ({ count: count + 1 }));
    return () => useOpenModals.setState(({ count }) => ({ count: count - 1 }));
  }, [open]);
}

/**
 * True when nothing is open over the app and the last one has had time to go. A pop-up that opens by itself waits for
 * this: iOS drops a `Modal` presented over another one, and the screen then ignores every touch until a restart.
 */
export function useModalsSettled(): boolean {
  const open = useOpenModals(({ count }) => count > 0);
  const [settled, setSettled] = useState(!open);
  if (open && settled) {
    setSettled(false);
  }
  useEffect(() => {
    if (open || settled) {
      return undefined;
    }
    const timer = setTimeout(() => setSettled(true), MODAL_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [open, settled]);
  return settled && !open;
}
