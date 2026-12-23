import { useSegments } from 'expo-router';
import * as Updates from 'expo-updates';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { getCurrentAnnouncement, type Announcement } from '@/core/api';
import { useRouteSettled } from '@/core/layout/useRouteSettled';

import { hasSeen, markSeen, unmarkSeen } from './seen';
import { useAppPopupStore } from './store';

/** The first route segment of the five tabs (`app/(main)/`): no sheet, pushed screen or onboarding is open. */
const MAIN_GROUP = '(main)';

/**
 * The «What's new» announcement to show now (ADR 0103), or null. It checks on launch and on return to the foreground,
 * offers only the newest live announcement, and only if this phone hasn't seen it. It shows at most once a session,
 * only over the five tabs, only after the force-update check has settled and while no OTA update is being checked,
 * downloaded or waiting to restart, never with the force-update pop-up, and
 * is marked seen the moment it appears, so a force-quit never brings it back. Offline or any failure means nothing to
 * show.
 */
export function useWhatsNew(): { announcement: Announcement | null; close(): void } {
  const segments = useSegments() as readonly string[];
  const first = segments[0];
  // The player or a sheet that was just left may still be closing.
  const routeSettled = useRouteSettled(segments);
  const forceUpdateChecked = useAppPopupStore((state) => state.forceUpdateChecked);
  const forceUpdateVisible = useAppPopupStore((state) => state.forceUpdateVisible);
  // A tab's first-open intro goes first; «What's new» shows once it closes (ADR 0119).
  const tabIntroVisible = useAppPopupStore((state) => state.tabIntroVisible);
  const newsVisible = useAppPopupStore((state) => state.newsVisible);
  const setWhatsNewStatus = useAppPopupStore((state) => state.setWhatsNewStatus);
  // An OTA that is checking or downloading may end in the restart pop-up, whose reload would swallow the popup.
  const { isChecking, isDownloading, isUpdatePending } = Updates.useUpdates();
  const otaPending = Updates.isEnabled && isUpdatePending;
  const otaBusy = Updates.isEnabled && (isChecking || isDownloading);
  const preempted = forceUpdateVisible || otaPending;
  // The newest unseen announcement, until it is shown or closed. Seen is checked once, when it arrives.
  const [pending, setPending] = useState<Announcement | null>(null);
  const [shown, setShown] = useState<Announcement | null>(null);
  // The gate mounts once in the root layout, so a ref holds "shown this session".
  const shownThisSession = useRef(false);

  useEffect(() => {
    async function check(): Promise<void> {
      if (shownThisSession.current) {
        return;
      }
      try {
        const announcement = await getCurrentAnnouncement();
        const due = announcement !== null && !hasSeen(announcement.id);
        setPending(due ? announcement : null);
        setWhatsNewStatus(due ? 'waiting' : 'idle');
      } catch {
        // Offline is normal: the next launch or foreground tries again.
        setWhatsNewStatus('idle');
      }
    }

    void check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void check();
      }
    });
    return () => {
      subscription.remove();
    };
  }, [setWhatsNewStatus]);

  useEffect(() => {
    // Read the store afresh: the force-update gate's effect may have changed it earlier in this same commit.
    const popups = useAppPopupStore.getState();
    if (
      pending === null ||
      shownThisSession.current ||
      first !== MAIN_GROUP ||
      !routeSettled ||
      !popups.forceUpdateChecked ||
      popups.forceUpdateVisible ||
      popups.tabIntroVisible ||
      popups.newsVisible ||
      otaBusy ||
      otaPending
    ) {
      return;
    }
    shownThisSession.current = true;
    // Claimed now, in this effect, so a tab intro deciding in the same commit sees it (ADR 0119): the two never overlap.
    popups.setWhatsNewVisible(true);
    popups.setWhatsNewStatus('shown');
    markSeen(pending.id);
    setShown(pending);
    setPending(null);
  }, [
    first,
    forceUpdateChecked,
    forceUpdateVisible,
    tabIntroVisible,
    newsVisible,
    otaBusy,
    otaPending,
    pending,
    routeSettled,
    setWhatsNewStatus,
  ]);

  // An update pop-up took over before either button was tapped: drop it, and unmark it below so it shows after the
  // update's reload. Adjusted during render, React's pattern for state that follows other state.
  const [preemptedId, setPreemptedId] = useState<number | null>(null);
  if (shown !== null && preempted) {
    setShown(null);
    setPreemptedId(shown.id);
  }

  useEffect(() => {
    if (preemptedId !== null) {
      unmarkSeen(preemptedId);
      // The gate may never have shown it, so its own effect would not clear the claim: clear it here (ADR 0119 §6).
      useAppPopupStore.getState().setWhatsNewVisible(false);
      useAppPopupStore.getState().setWhatsNewStatus('waiting');
    }
  }, [preemptedId]);

  // The claim stays until the dialog has hidden; the gate clears it then (ADR 0119 §6).
  const close = useCallback(() => setShown(null), []);

  return { announcement: forceUpdateChecked && !preempted ? shown : null, close };
}
