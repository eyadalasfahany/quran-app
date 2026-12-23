import { useSegments } from 'expo-router';
import * as Updates from 'expo-updates';
import { useEffect, useRef, useState } from 'react';

import { useRouteSettled } from '@/core/layout/useRouteSettled';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { useDiscoverState } from '@/features/discover/hooks/useDiscover';
import { useAppPopupStore } from '@/features/whats-new/store';

import { chooseNews } from '../choose';
import { usePhonePermission } from '../hooks/use-phone-permission';
import { isNewsAsked, isNewsEnabled, markNewsAsked, unmarkNewsAsked } from '../state';

import { NewsSheet } from './NewsSheet';

/** The first route segment of the five tabs (`app/(main)/`): no sheet, pushed screen or onboarding is open. */
const MAIN_GROUP = '(main)';

/**
 * Whether this start may show the news sheet at all (ADR 0134). A reader who finished onboarding before this start
 * (or who has read before, as the tab intros count upgrades) is eligible at once. A new install is not eligible in
 * its first session, so it becomes eligible on the next cold start. Read once when the gate mounts.
 */
export function isNewsEligibleAtStart(): boolean {
  return (
    storage.getBoolean(storageKeys.onboardingCompleted) === true || storage.contains(storageKeys.readerLastVerseKey)
  );
}

/**
 * Shows the «أخبار طيبة» sheet once, on a tab, after the other pop-ups have settled (ADR 0134). It claims the popup store
 * atomically, so «What's new» and the tab intros wait for it. It is marked asked the moment it appears; an update pop-up
 * that takes over before an answer un-marks it, so it asks again later. Never shown again in the same session.
 */
export function NewsSheetGate() {
  const segments = useSegments() as readonly string[];
  const first = segments[0];
  // The player or a sheet that was just left may still be closing.
  const routeSettled = useRouteSettled(segments);
  const [eligible] = useState(isNewsEligibleAtStart);
  const permission = usePhonePermission();
  const forceUpdateChecked = useAppPopupStore((state) => state.forceUpdateChecked);
  const forceUpdateVisible = useAppPopupStore((state) => state.forceUpdateVisible);
  const tabIntroId = useAppPopupStore((state) => state.tabIntroId);
  const whatsNewStatus = useAppPopupStore((state) => state.whatsNewStatus);
  const whatsNewVisible = useAppPopupStore((state) => state.whatsNewVisible);
  const newsVisible = useAppPopupStore((state) => state.newsVisible);
  const claimNews = useAppPopupStore((state) => state.claimNews);
  const closeNews = useAppPopupStore((state) => state.closeNews);
  const releaseNews = useAppPopupStore((state) => state.releaseNews);
  const visible = useAppPopupStore((state) => state.newsOpen);
  const tourStep = useDiscoverState().tourStep;
  const { isChecking, isDownloading, isUpdatePending } = Updates.useUpdates();
  const otaBusy = Updates.isEnabled && (isChecking || isDownloading || isUpdatePending);
  const otaPending = Updates.isEnabled && isUpdatePending;

  const shownThisSession = useRef(false);
  const answered = useRef(false);
  const busy = useRef(false);

  // An update pop-up takes over: the sheet closes, and if no answer was given it is asked again after the reload.
  const preempted = forceUpdateVisible || otaPending;
  useEffect(() => {
    if (visible && preempted) {
      closeNews();
      if (!answered.current) {
        unmarkNewsAsked();
      }
    }
  }, [closeNews, preempted, visible]);

  useEffect(() => {
    if (!eligible || shownThisSession.current || visible || first !== MAIN_GROUP || !routeSettled) {
      return;
    }
    if (permission === null || permission === 'denied' || isNewsAsked() || isNewsEnabled()) {
      return;
    }
    if (!forceUpdateChecked || forceUpdateVisible || otaBusy || otaPending || tourStep !== null || tabIntroId !== null) {
      return;
    }
    // «What's new» and other news state are checked by the store claim; they are listed below so this effect re-runs.
    if (!claimNews()) {
      return;
    }
    shownThisSession.current = true;
    answered.current = false;
    markNewsAsked();
  }, [
    claimNews,
    eligible,
    first,
    forceUpdateChecked,
    forceUpdateVisible,
    otaBusy,
    otaPending,
    newsVisible,
    permission,
    routeSettled,
    tabIntroId,
    tourStep,
    visible,
    whatsNewStatus,
    whatsNewVisible,
  ]);

  const answer = async (on: boolean) => {
    if (busy.current) {
      return;
    }
    busy.current = true;
    answered.current = true;
    try {
      if (on) {
        await chooseNews(true);
      }
    } finally {
      busy.current = false;
      closeNews();
    }
  };

  return (
    <NewsSheet
      onHidden={releaseNews}
      onNo={() => void answer(false)}
      onYes={() => void answer(true)}
      visible={visible}
    />
  );
}
