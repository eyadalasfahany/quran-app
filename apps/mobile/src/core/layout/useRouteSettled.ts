import { useEffect, useState } from 'react';

import { MODAL_SETTLE_MS, useModalsSettled } from './open-modals';

export const ROUTE_SETTLE_MS = MODAL_SETTLE_MS;

/**
 * False while a sheet or dialog is open over the route (`useModalsSettled`), and for a moment after the route changes,
 * while the screen that was left may still be closing. A pop-up that opens
 * by itself waits for this: on iOS a `Modal` presented while the player or a sheet is still being removed is dropped, and
 * an invisible layer then takes every touch. A route that was already there at mount counts as settled.
 */
export function useRouteSettled(segments: readonly string[]): boolean {
  const key = segments.join('/');
  const [last, setLast] = useState(key);
  const [settled, setSettled] = useState(true);
  if (key !== last) {
    setLast(key);
    setSettled(false);
  }
  useEffect(() => {
    if (settled) {
      return undefined;
    }
    const timer = setTimeout(() => setSettled(true), ROUTE_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [last, settled]);
  const modalsSettled = useModalsSettled();
  return settled && key === last && modalsSettled;
}
