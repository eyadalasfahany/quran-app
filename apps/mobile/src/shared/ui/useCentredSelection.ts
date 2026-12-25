import { useEffect, useRef } from 'react';
import type { LayoutChangeEvent, ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

/**
 * Keeps the selected item of a sideways row in view: the row opens on it, and glides when the selection moves. Scroll
 * offsets and item positions are both measured from the content's left edge, so it works in Arabic and English alike, and
 * the scroll view clamps the ends. The content needs `flexGrow: 1`: iOS mirrors a right-to-left offset against the content's
 * width, so scrolling a row narrower than the screen, even to 0, pushes it to the left.
 * `offset` is where the items' parent starts inside the scroll content.
 */
export function useCentredSelection(index: number, offset = 0) {
  const reduceMotion = useReducedMotion();
  const ref = useRef<ScrollViewInstance>(null);
  const items = useRef<{ x: number; width: number }[]>([]);
  const viewport = useRef(0);
  // The first placement jumps; later moves glide.
  const placed = useRef(false);

  const centre = () => {
    const item = items.current[index];
    if (item !== undefined && viewport.current > 0) {
      const x = offset + item.x + item.width / 2 - viewport.current / 2;
      ref.current?.scrollTo({ x: Math.max(0, x), animated: placed.current && !reduceMotion });
      placed.current = true;
    }
  };

  useEffect(() => {
    centre();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `centre` reads refs; only a new index moves the row.
  }, [index, reduceMotion]);

  return {
    /** Spread on the ScrollView. */
    scrollProps: {
      ref,
      onLayout: (event: LayoutChangeEvent) => {
        viewport.current = event.nativeEvent.layout.width;
        centre();
      },
    },
    /** For item `i`'s onLayout. In Arabic the first item sits at the content's far end, so its place is known only here. */
    onItemLayout: (i: number) => (event: LayoutChangeEvent) => {
      const { x, width } = event.nativeEvent.layout;
      items.current[i] = { x, width };
      if (i === index) {
        centre();
      }
    },
  };
}
