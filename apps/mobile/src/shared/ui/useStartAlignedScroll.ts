import { useRef } from 'react';
import { I18nManager, Platform, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native';

/**
 * The offset that shows a right-to-left scrollable track's start (its first segment, on the right). iOS lays such a
 * track out from its far end, so the start sits at the largest offset; other platforms and fitting tracks need none.
 */
export function rtlStartOffset(contentWidth: number, viewportWidth: number, isRtl: boolean, os: string): number | null {
  if (!isRtl || os !== 'ios' || contentWidth <= viewportWidth) {
    return null;
  }
  return contentWidth - viewportWidth;
}

/** Props for a horizontal ScrollView that must open at its first item in Arabic too. Spread them on the ScrollView. */
export function useStartAlignedScroll() {
  const ref = useRef<ScrollViewInstance>(null);
  const sizes = useRef({ content: 0, viewport: 0 });

  const align = () => {
    const x = rtlStartOffset(sizes.current.content, sizes.current.viewport, I18nManager.isRTL, Platform.OS);
    if (x !== null) {
      ref.current?.scrollTo({ x, animated: false });
    }
  };

  return {
    ref,
    onContentSizeChange: (width: number) => {
      sizes.current.content = width;
      align();
    },
    onLayout: (event: LayoutChangeEvent) => {
      sizes.current.viewport = event.nativeEvent.layout.width;
      align();
    },
  };
}
