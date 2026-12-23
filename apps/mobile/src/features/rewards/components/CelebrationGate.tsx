import { useSegments } from 'expo-router';
import * as Updates from 'expo-updates';
import { useEffect, useState } from 'react';

import { useRouteSettled } from '@/core/layout/useRouteSettled';
import { useDiscoverState } from '@/features/discover/hooks/useDiscover';
import { usePlayerStore } from '@/features/audio/playerStore';
import { useAppPopupStore } from '@/features/whats-new/store';

import { canCelebrate } from '../celebration-routes';
import { hasSeenRewardsIntro, isRewardsIntroRoute } from '../intro';
import { finishCelebration, useCelebration } from '../state/rewards-store';
import type { Celebration } from '../state/contract';

import { BadgeEarnedDialog } from './BadgeEarnedDialog';

/** The claim the celebration holds on the popup store's one intro slot, so the other pop-ups wait for it. */
export const CELEBRATION_CLAIM = 'rewards-celebration';

/**
 * Shows the badges earned since the last celebration (`rewards.md` §5.3), on a calm route only (`canCelebrate`), and
 * never beside the force-update pop-up, «What's new», a tab intro, the Discover tour, an OTA update or a recitation that
 * is playing. It waits: a celebration that cannot show now is kept and shows when the screen is calm.
 *
 * The one-time «الأوسمة والمواظبة» intro comes first on Home, the only place it opens: while it is still to be seen there, this waits, so the two never open
 * together (the intro claims the tab-intro slot, and the celebration follows once the intro has hidden).
 *
 * It opens by claiming that same slot, and keeps it until the sheet has fully hidden: iOS silently drops a modal that is
 * presented while another is up or still closing. Once open it stays until it is closed or the route changes.
 *
 * What shows is frozen when the sheet opens: a badge earned while it is up waits for the next celebration, and closing
 * marks exactly the frozen batch as celebrated. The content stays on screen through the exit animation.
 */
export function CelebrationGate() {
  const segments = useSegments() as readonly string[];
  const live = useCelebration();
  const forceUpdateChecked = useAppPopupStore((state) => state.forceUpdateChecked);
  const forceUpdateVisible = useAppPopupStore((state) => state.forceUpdateVisible);
  const whatsNewVisible = useAppPopupStore((state) => state.whatsNewVisible);
  const tabIntroVisible = useAppPopupStore((state) => state.tabIntroVisible);
  const newsVisible = useAppPopupStore((state) => state.newsVisible);
  const claimed = useAppPopupStore((state) => state.tabIntroId === CELEBRATION_CLAIM);
  const claimTabIntro = useAppPopupStore((state) => state.claimTabIntro);
  const releaseTabIntro = useAppPopupStore((state) => state.releaseTabIntro);
  const tourStep = useDiscoverState().tourStep;
  const reciting = usePlayerStore((state) => state.status === 'playing' || state.status === 'loading');
  const { isChecking, isDownloading, isUpdatePending } = Updates.useUpdates();
  const otaBusy = Updates.isEnabled && (isChecking || isDownloading || isUpdatePending);
  // The intro opens on Home only, so it goes first there; anywhere else the badge does not wait for it.
  const introPending = isRewardsIntroRoute(segments) && !hasSeenRewardsIntro();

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
    reciting ||
    introPending;
  const calmRoute = canCelebrate(segments);
  const ready = live !== null && calmRoute && !blocked;

  // The batch on screen: frozen when the slot is claimed, kept after the sheet closes so the exit animation shows it.
  const [shown, setShown] = useState<Celebration | null>(null);
  const [wasClaimed, setWasClaimed] = useState(false);
  // Set by closing: the sheet is on its way out, and the slot is still held until it has hidden.
  const [closing, setClosing] = useState(false);
  if (claimed !== wasClaimed) {
    setWasClaimed(claimed);
    if (claimed) {
      setShown(live);
      setClosing(false);
    }
  }
  const visible = claimed && wasClaimed && !closing && calmRoute && shown !== null;

  useEffect(() => {
    // Read the store afresh: the force-update gate's effect may have changed it earlier in this same commit.
    if (ready && !useAppPopupStore.getState().forceUpdateVisible) {
      claimTabIntro(CELEBRATION_CLAIM);
    }
  }, [claimTabIntro, ready]);
  // The data was cleared between the claim and the render: nothing opened, so nothing will report that it has hidden.
  const empty = claimed && wasClaimed && shown === null;
  useEffect(() => {
    if (empty) {
      releaseTabIntro(CELEBRATION_CLAIM);
    }
  }, [empty, releaseTabIntro]);
  // A gate that holds no claim releases nothing.
  useEffect(() => () => releaseTabIntro(CELEBRATION_CLAIM), [releaseTabIntro]);

  return (
    <BadgeEarnedDialog
      celebration={shown}
      onClose={() => {
        if (!visible) {
          return;
        }
        setClosing(true);
        finishCelebration(shown);
      }}
      onHidden={() => releaseTabIntro(CELEBRATION_CLAIM)}
      testID="badge-earned"
      visible={visible}
    />
  );
}
