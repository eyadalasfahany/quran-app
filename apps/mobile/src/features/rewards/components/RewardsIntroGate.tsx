import { router, useSegments } from 'expo-router';
import * as Updates from 'expo-updates';
import { useEffect, useRef, useState } from 'react';

import { useRouteSettled } from '@/core/layout/useRouteSettled';
import { useDiscoverState } from '@/features/discover/hooks/useDiscover';
import { isOnboardingComplete } from '@/features/onboarding/onboarding-state';
import { useAppPopupStore } from '@/features/whats-new/store';

import { hasSeenRewardsIntro, isRewardsIntroRoute, markRewardsIntroSeen } from '../intro';

import { RewardsIntroDialog } from './RewardsIntroDialog';

/**
 * The claim this intro holds on the popup store's one tab-intro slot (`claimTabIntro`). «What's new» and the tab intros
 * wait while it is up, and it waits while they are up, so the pop-ups never overlap (ADR 0119).
 */
export const REWARDS_INTRO_CLAIM = 'rewards-intro';

/**
 * Shows the «الأوسمة والمواظبة» intro once (`rewards.md` §5.4): on the Home tab, after onboarding, and never beside the
 * force-update pop-up, «What's new», a tab intro, the Discover tour or an OTA update. It waits, it is never dropped.
 * Closing it stores the one-time flag; «عرض الأوسمة» closes it and then opens the rewards screen once it has hidden.
 */
export function RewardsIntroGate() {
  const segments = useSegments() as readonly string[];
  const onHome = isRewardsIntroRoute(segments);
  const [seen, setSeen] = useState(hasSeenRewardsIntro);
  // Stays mounted after dismissal until the Modal has hidden: unmounting a still-presented iOS Modal leaves an invisible
  // layer over the app that takes every touch (as TabIntroGate does).
  const [hidden, setHidden] = useState(seen);
  const claimed = useAppPopupStore((state) => state.tabIntroId === REWARDS_INTRO_CLAIM);
  // Closing hides the sheet at once; the slot is held until it has hidden, because iOS silently drops a modal that opens
  // while another is still closing.
  const open = claimed && !seen;
  const forceUpdateChecked = useAppPopupStore((state) => state.forceUpdateChecked);
  const forceUpdateVisible = useAppPopupStore((state) => state.forceUpdateVisible);
  const whatsNewVisible = useAppPopupStore((state) => state.whatsNewVisible);
  const tabIntroVisible = useAppPopupStore((state) => state.tabIntroVisible);
  const newsVisible = useAppPopupStore((state) => state.newsVisible);
  const claimTabIntro = useAppPopupStore((state) => state.claimTabIntro);
  const releaseTabIntro = useAppPopupStore((state) => state.releaseTabIntro);
  const tourStep = useDiscoverState().tourStep;
  // An OTA that is busy or waiting to restart shows its own pop-up, as «What's new» does (use-whats-new.ts).
  const { isChecking, isDownloading, isUpdatePending } = Updates.useUpdates();
  const otaBusy = Updates.isEnabled && (isChecking || isDownloading || isUpdatePending);
  // The player or a sheet that was just left may still be closing.
  const routeSettled = useRouteSettled(segments);
  const blocked =
    !routeSettled ||
    !forceUpdateChecked ||
    forceUpdateVisible ||
    whatsNewVisible ||
    tabIntroVisible ||
    newsVisible ||
    tourStep !== null ||
    otaBusy ||
    !isOnboardingComplete();
  // Set by «عرض الأوسمة»: the rewards screen opens once the sheet has hidden, never under it.
  const openRewardsAfterHide = useRef(false);

  useEffect(() => {
    // Read the store afresh: the force-update gate's effect may have changed it earlier in this same commit.
    if (!seen && onHome && !blocked && !useAppPopupStore.getState().forceUpdateVisible) {
      claimTabIntro(REWARDS_INTRO_CLAIM);
    }
  }, [blocked, claimTabIntro, onHome, seen]);
  // A gate that holds no claim releases nothing.
  useEffect(() => () => releaseTabIntro(REWARDS_INTRO_CLAIM), [releaseTabIntro]);

  const dismiss = () => {
    markRewardsIntroSeen();
    setSeen(true);
  };

  if (hidden && !open) {
    return null;
  }

  return (
    <RewardsIntroDialog
      onClose={dismiss}
      onHidden={() => {
        setHidden(true);
        releaseTabIntro(REWARDS_INTRO_CLAIM);
        if (openRewardsAfterHide.current) {
          openRewardsAfterHide.current = false;
          router.push('/rewards');
        }
      }}
      onOpenRewards={() => {
        openRewardsAfterHide.current = true;
        dismiss();
      }}
      visible={open}
    />
  );
}
