import { useCallback, useRef, useState, type RefObject } from 'react';

export type Rect = { x: number; y: number; width: number; height: number };

/** True when the whole of `inner` lies inside `outer`, both in the window's coordinates. */
export function isRectInside(inner: Rect, outer: Rect): boolean {
  return inner.y >= outer.y && inner.y + inner.height <= outer.y + outer.height && inner.x >= outer.x && inner.x + inner.width <= outer.x + outer.width;
}

type Measurable = { measureInWindow: (callback: (x: number, y: number, width: number, height: number) => void) => void };

function measureOf(ref: RefObject<unknown>): Promise<Rect | null> {
  const node = ref.current as unknown as Measurable | null;
  if (node === null || typeof node.measureInWindow !== 'function') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    node.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
  });
}

/**
 * Decides where the question's countdown is drawn (the developer's rule: it is always on screen). The big ring stays under
 * the question; when any part of it is outside the visible area (a long question, a small window, a large text, a landscape
 * phone, or the person has scrolled to the options), `pinned` is true and the screen draws the same countdown in the top bar.
 * It is measured, never guessed from the device: the ring's slot and the scroll view are measured in the window on their
 * layout and on every scroll. State changes only when the answer flips. `enabled` false (no open question) means nothing is
 * pinned and nothing is measured.
 */
export function useTimerPlacement<Slot extends object, Viewport extends object>(
  enabled: boolean,
): {
  pinned: boolean;
  slotRef: RefObject<Slot | null>;
  viewportRef: RefObject<Viewport | null>;
  onMeasure: () => void;
} {
  const slotRef = useRef<Slot | null>(null);
  const viewportRef = useRef<Viewport | null>(null);
  const [outside, setOutside] = useState(false);

  const onMeasure = useCallback(() => {
    if (!enabled) {
      setOutside(false);
      return;
    }
    void Promise.all([measureOf(slotRef), measureOf(viewportRef)]).then(([slot, viewport]) => {
      if (slot === null || viewport === null) {
        return;
      }
      setOutside(!isRectInside(slot, viewport));
    });
  }, [enabled]);

  return { pinned: enabled && outside, slotRef, viewportRef, onMeasure };
}
