import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { SqlExecutor } from '@/core/db/sql-executor';
import type { SvgMushafKey } from '@/core/mushaf-pack';
import { useTheme } from '@/core/theme';

import { publishKhatmaMarkedNotice } from '@/features/khatma/marked-notice';

import { AyahPanelContent } from '../panels/AyahPanelContent';
import type { PanelTab } from '../selection';
import { useRiwayahVerse, type RiwayahNumbering } from '../riwayah-verse';
import { sheetShapeFor } from '../form-sheet';
import { PanelTabs } from './PanelTabs';
import { SheetFrame } from './SheetFrame';
import { useSheet } from './sheet-context';

export function SheetContainer({
  verseKey,
  tab,
  onClose,
  onTabChange,
  onVerseChange,
  executor,
  riwayah = 'hafs',
  numbering = riwayah === 'hafs' ? 'hafs' : 'riwayah',
  testID = 'sheet-container',
}: {
  verseKey: string;
  tab: PanelTab;
  onClose?: () => void;
  /** Reports the tab the reader switched to, so the sheet around it can resize. */
  onTabChange?: (tab: PanelTab) => void;
  /** Reports the ayah the reader moved to inside the sheet (next or previous). */
  onVerseChange?: (verseKey: string) => void;
  executor?: SqlExecutor | null;
  /** The riwayah of the tapped page; not Hafs shows only a note (RiwayahAyahUnavailable), without tabs. */
  riwayah?: SvgMushafKey;
  /** The numbering of the key (ADR 0100): riwayah page taps are the riwayah's own numbers. */
  numbering?: RiwayahNumbering;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const sheet = useSheet();
  const [currentTab, setCurrentTab] = useState<PanelTab>(tab);
  const [currentKey, setCurrentKey] = useState(verseKey);
  // The tabs show unless a riwayah ayah has no text to read: then the panel shows only its unavailable note (ADR 0100).
  const [keySurah = 0, keyAyah = 0] = currentKey.split(':').map(Number);
  const riwayahReady = useRiwayahVerse(keySurah, keyAyah, riwayah, numbering) !== null;
  const showTabs = numbering === 'hafs' || riwayah === 'hafs' || riwayahReady;
  const changeVerse = (next: string) => {
    setCurrentKey(next);
    onVerseChange?.(next);
  };
  const changeTab = (next: PanelTab) => {
    // The tafsir and the word meanings read at full height, so switching to either lifts the sheet.
    if (next !== 'actions') {
      sheet?.expand();
    }
    setCurrentTab(next);
    onTabChange?.(next);
  };

  return (
    <SheetFrame grabber={currentTab === 'actions' ? 'strong' : 'compact'} shape={sheetShapeFor(currentTab)}>
      <View
        accessibilityLabel={t('reader.sheet.label')}
        style={{
          flex: 1,
          gap: theme.space[4],
          padding: theme.space[4],
          paddingTop: theme.space[5],
        }}
        testID={testID}
      >
        {showTabs ? <PanelTabs onChange={changeTab} testID={`${testID}-tabs`} value={currentTab} /> : null}
        <AyahPanelContent
          executor={executor}
          layout="sheet"
          onClose={onClose ?? sheet?.close ?? (() => router.back())}
          onKhatmaMarked={publishKhatmaMarkedNotice}
          onTabChange={changeTab}
          onVerseChange={changeVerse}
          numbering={numbering}
          riwayah={riwayah}
          tab={currentTab}
          testID={`${testID}-content`}
          verseKey={currentKey}
        />
      </View>
    </SheetFrame>
  );
}
