import type { LayoutChangeEvent } from 'react-native';
import { useState } from 'react';

import { fitsImage, nextTextSize, SHARE_SHAPE_SPECS, toImagePx, type ShareShape } from './ayah-image-fit';

type FitState = {
  /** The content the sizes were measured for. A new key starts again at the largest size. */
  key: string;
  fontSize: number;
  heightPx: number | null;
  /** True once a layout fits, or the smallest size has been measured. */
  done: boolean;
  overflow: boolean;
};

function startFor(key: string, shape: ShareShape): FitState {
  return { key, fontSize: SHARE_SHAPE_SPECS[shape].textSizes[0]!, heightPx: null, done: false, overflow: false };
}

/**
 * Steps the Quran text size down until the captured card fits its shape's height (ADR 0120 items 4, 14).
 * The key covers the shape as well as the text, so another shape is measured from its largest size.
 * `width` is the card's layout width in points; the measured height is converted to image px with it.
 */
export function useAyahImageFit(
  contentKey: string,
  width: number,
  shape: ShareShape,
): {
  fontSize: number;
  heightPx: number | null;
  measuring: boolean;
  overflow: boolean;
  onLayout: (event: LayoutChangeEvent) => void;
} {
  const [stored, setStored] = useState<FitState>(() => startFor(contentKey, shape));
  // A new content key restarts at the largest size. It is set during render, as AyahActionsPanel does, not in an effect.
  const state = stored.key === contentKey ? stored : startFor(contentKey, shape);
  if (state !== stored) {
    setStored(state);
  }

  const onLayout = (event: LayoutChangeEvent) => {
    const heightPx = toImagePx(event.nativeEvent.layout.height, width, shape);
    if (fitsImage(heightPx, shape)) {
      setStored({ ...state, heightPx, done: true });
      return;
    }
    const smaller = nextTextSize(state.fontSize, shape);
    if (smaller === null) {
      setStored({ ...state, heightPx, done: true, overflow: true });
      return;
    }
    setStored({ ...state, fontSize: smaller, heightPx, done: false });
  };

  return {
    fontSize: state.fontSize,
    heightPx: state.heightPx,
    measuring: !state.done,
    overflow: state.overflow,
    onLayout,
  };
}
