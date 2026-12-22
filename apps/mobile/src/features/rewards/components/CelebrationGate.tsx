import { useSegments } from 'expo-router';
import * as Updates from 'expo-updates';
import { useState } from 'react';

import { useDiscoverState } from '@/features/discover/hooks/useDiscover';
import { usePlayerStore } from '@/features/audio/playerStore';
import { useAppPopupStore } from '@/features/whats-new/store';

import { canCelebrate } from '../celebration-routes';
import { hasSeenRewardsIntro } from '../intro';
import { finishCelebration, useCelebration } from '../state/rewards-store';
import type { Celebration } from '../state/contract';

import { BadgeEarnedDialog } from './BadgeEarnedDialog';

/**
 * Shows the badges earned since the last celebration (`rewards.md` §5.3), on a calm route only (`canCelebrate`), and
 * never beside the force-update pop-up, «What's new», a tab intro, the Discover tour, an OTA update or a recitation that
 * is playing. It waits: a celebration that cannot show now is kept and shows when the screen is calm.
 *
 * The one-time «الأوسمة والمواظبة» intro comes first: while it is still to be seen, this waits, so the two never open
 * together (the intro claims the tab-intro slot, and the celebration follows once the intro is closed).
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
  const tourStep = useDiscoverState().tourStep;
  const reciting = usePlayerStore((state) => state.status === 'playing' || state.status === 'loading');
  const { isChecking, isDownloading, isUpdatePending } = Updates.useUpdates();
  const otaBusy = Updates.isEnabled && (isChecking || isDownloading || isUpdatePending);
  const introPending = !hasSeenRewardsIntro();

  const blocked =
    !forceUpdateChecked ||
    forceUpdateVisible ||
    whatsNewVisible ||
    tabIntroVisible ||
    tourStep !== null ||
    otaBusy ||
    reciting ||
    introPending;
  const calm = live !== null && canCelebrate(segments) && !blocked;

  const [open, setOpen] = useState(false);
  // The batch on screen: frozen when the sheet opens, kept after it closes so the exit animation shows it.
  const [shown, setShown] = useState<Celebration | null>(null);

  // Opening and closing follow the calm state while rendering (React's own pattern for state derived from props), so the
  // sheet never shows a frame late and no effect is needed.
  if (open && !calm) {
    setOpen(false);
  } else if (!open && calm && live !== null) {
    setShown(live);
    setOpen(true);
  }

  return (
    <BadgeEarnedDialog
      celebration={shown}
      onClose={() => {
        setOpen(false);
        if (shown !== null) {
          finishCelebration(shown);
        }
      }}
      testID="badge-earned"
      visible={open}
    />
  );
}
