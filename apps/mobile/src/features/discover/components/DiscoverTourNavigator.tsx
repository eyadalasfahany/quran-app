import { router } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useAppPopupStore } from '@/features/whats-new/store';

import { useDiscoverState } from '../hooks/useDiscover';
import { DISCOVER_HREF, openAfterUnwind, openDiscoverEntry, TOUR_CLOSE_MS } from '../open';
import { DISCOVER_ENTRIES, type DiscoverId } from '../registry';
import { endTour, lastTourFinished, TOUR_ADVANCE_DELAY_MS } from '../store';

/** The pop-up slot's claim while the finished tour returns to the Discover list. */
const TOUR_RETURN_CLAIM = 'discover-tour';

/**
 * Drives the guided tour (ADR 0053, amended 3 Nov 2026). Renders nothing. When the tour's step changes it opens that
 * step's screen: at once when the tour starts, and after TOUR_ADVANCE_DELAY_MS when it moves on from a step. Before a
 * later step opens, the screens opened for earlier steps are closed and given time to leave, so each step replaces the
 * previous one. When the
 * tour runs out of steps those screens are closed and it returns to the Discover list. A tour left over from an earlier
 * launch is ended, so the app never opens on a tip the person did not ask for.
 */
export function DiscoverTourNavigator() {
  const { tourStep } = useDiscoverState();
  const previous = useRef<DiscoverId | null | undefined>(undefined);

  useEffect(() => {
    const before = previous.current;
    previous.current = tourStep;
    if (before === undefined) {
      if (tourStep !== null) {
        endTour();
      }
      return undefined;
    }
    if (tourStep === before) {
      return undefined;
    }
    if (tourStep === null) {
      // The widget step is a sheet on the Discover list itself: the person is already there.
      if (!lastTourFinished() || before === 'app.widget') {
        return undefined;
      }
      // Holds the pop-up slot on the way back to the list, so no intro opens over a screen that is closing.
      let release: ReturnType<typeof setTimeout> | undefined;
      const popups = useAppPopupStore.getState();
      popups.claimTabIntro(TOUR_RETURN_CLAIM);
      const cancel = openAfterUnwind(() => {
        router.navigate(DISCOVER_HREF);
        release = setTimeout(() => popups.releaseTabIntro(TOUR_RETURN_CLAIM), TOUR_CLOSE_MS);
      });
      return () => {
        cancel();
        clearTimeout(release);
        popups.releaseTabIntro(TOUR_RETURN_CLAIM);
      };
    }
    const entry = DISCOVER_ENTRIES.find((item) => item.id === tourStep);
    if (entry === undefined) {
      return undefined;
    }
    if (before === null) {
      openDiscoverEntry(entry);
      return undefined;
    }
    let cancel = () => undefined as void;
    const timer = setTimeout(() => {
      cancel = openAfterUnwind(() => openDiscoverEntry(entry));
    }, TOUR_ADVANCE_DELAY_MS);
    return () => {
      clearTimeout(timer);
      cancel();
    };
  }, [tourStep]);

  return null;
}
