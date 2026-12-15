import { useCallback, useState } from 'react';
import { useTabBarScrollStore } from '@/core/layout/tab-bar-scroll-store';
import { runOnJS, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

/**
 * Scroll-linked pinned hero (cards scroll over it) + tab-bar offset. `pastHero` turns true once the body sheet has
 * scrolled up under the status bar (offset beyond `pastHeroAt`), so the screen can switch the clock back to dark.
 */
export function useHomeHeroScroll() {
  const scrollY = useSharedValue(0);
  const pastHeroAt = useSharedValue(Number.POSITIVE_INFINITY);
  // How much taller the hero is than the scroll view (a landscape phone): it scrolls that far first, then pins.
  const heroOverflow = useSharedValue(0);
  const pastHeroShared = useSharedValue(false);
  const [pastHero, setPastHero] = useState(false);
  const reportOffset = useTabBarScrollStore((state) => state.reportOffset);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
      runOnJS(reportOffset)(event.contentOffset.y);
      const past = event.contentOffset.y > pastHeroAt.value;
      if (past !== pastHeroShared.value) {
        pastHeroShared.value = past;
        runOnJS(setPastHero)(past);
      }
    },
  });

  // translateY = scrollY cancels the scroll, so the hero stays fixed while later siblings (the cards) move over it. No
  // drift (developer, 15 Dec 2026: the green section does not move). Runs on the UI thread, so it holds on Android too.
  const heroAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: Math.max(0, scrollY.value - heroOverflow.value) }],
  }));

  // The body sheet reaches the status bar once the offset passes the hero's height less the overlap and the top inset.
  const setPastHeroAt = useCallback((offset: number) => {
    pastHeroAt.set(offset);
  }, [pastHeroAt]);

  const setHeroOverflow = useCallback((overflow: number) => {
    heroOverflow.set(Math.max(0, overflow));
  }, [heroOverflow]);

  return { heroAnimatedStyle, pastHero, scrollHandler, scrollY, setHeroOverflow, setPastHeroAt };
}
