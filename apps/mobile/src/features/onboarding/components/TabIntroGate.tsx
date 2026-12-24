import { useIsFocused } from 'expo-router';
import * as Updates from 'expo-updates';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useModalsSettled } from '@/core/layout/open-modals';
import { useDiscoverState } from '@/features/discover/hooks/useDiscover';
import { useAppPopupStore } from '@/features/whats-new/store';

import { markTabIntroSeen, hasSeenTabIntro, type TabIntroId } from '../tab-intro-state';
import { TAB_INTROS } from '../tab-intros';

import { TabIntroSheet } from './TabIntroSheet';

/**
 * Shows a tab's intro the first time the tab's root screen gets focus (ADR 0119 §2, §6). It waits while the force-update
 * check is unsettled or a pop-up is up, while «What's new» is on screen, while an OTA update is checking, downloading or
 * waiting to restart (its restart pop-up could not open over the intro on iOS), and while an «اكتشف طيبة» tour step is
 * showing. Once it opens it stays open until dismissed, even if focus or a blocker changes. A dismissed intro never
 * shows again, and a seen tab mounts no sheet. It tells the popup store while it is open, so «What's new» waits for it.
 */
export function TabIntroGate({ id }: { id: TabIntroId }) {
  const { t } = useTranslation();
  // The keys come from TAB_INTROS as plain strings (checked against the locale files by tab-intros.test.ts).
  const text = (key: string) => t(key as never) as string;
  const [seen, setSeen] = useState(() => hasSeenTabIntro(id));
  // Stays mounted after dismissal until the Modal has hidden: unmounting a still-presented iOS Modal leaves an invisible
  // layer over the app that takes every touch.
  const [hidden, setHidden] = useState(seen);
  // Open when this tab holds the store's intro claim; latched until dismissed or unmounted. The claim is kept until the
  // sheet has hidden, because iOS silently drops a modal that opens while another is still closing.
  const claimed = useAppPopupStore((state) => state.tabIntroId === id);
  const open = claimed && !seen;
  const focused = useIsFocused();

  const forceUpdateChecked = useAppPopupStore((state) => state.forceUpdateChecked);
  const forceUpdateVisible = useAppPopupStore((state) => state.forceUpdateVisible);
  const whatsNewVisible = useAppPopupStore((state) => state.whatsNewVisible);
  const newsVisible = useAppPopupStore((state) => state.newsVisible);
  const tourStep = useDiscoverState().tourStep;
  // An OTA that is busy or waiting to restart shows its own pop-up, as «What's new» does (use-whats-new.ts).
  const { isChecking, isDownloading, isUpdatePending } = Updates.useUpdates();
  const otaBusy = Updates.isEnabled && (isChecking || isDownloading || isUpdatePending);
  const modalsSettled = useModalsSettled();
  const blocked =
    !modalsSettled || !forceUpdateChecked || forceUpdateVisible || whatsNewVisible || newsVisible || tourStep !== null || otaBusy;

  const claimTabIntro = useAppPopupStore((state) => state.claimTabIntro);
  const releaseTabIntro = useAppPopupStore((state) => state.releaseTabIntro);

  // Decided in an effect and claimed in the store at once, so «What's new» deciding in the same commit sees the claim
  // and waits, and an intro never opens beside it (ADR 0119 §6).
  useEffect(() => {
    if (!seen && focused && !blocked) {
      claimTabIntro(id);
    }
  }, [blocked, claimTabIntro, focused, id, seen]);
  // A closed gate on another tab holds no claim, so its release does nothing.
  useEffect(() => () => releaseTabIntro(id), [id, releaseTabIntro]);

  if (hidden && !open) {
    return null;
  }

  const def = TAB_INTROS[id];
  return (
    <TabIntroSheet
      icon={def.icon}
      line={text(def.lineKey)}
      okLabel={text('onboarding.tabIntro.ok')}
      onDismiss={() => {
        markTabIntroSeen(id);
        setSeen(true);
      }}
      onHidden={() => {
        setHidden(true);
        releaseTabIntro(id);
      }}
      rows={def.rows.map((row) => ({ icon: row.icon, line: text(row.lineKey), title: text(row.titleKey), tone: row.tone }))}
      testID={`tab-intro-${id}`}
      title={text(def.titleKey)}
      visible={open}
    />
  );
}
