import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share } from 'react-native';

import { openContentDb } from '@/core/db/content/open';
import { formatNumber, useLocale } from '@/core/i18n';
import { useViewReport } from '@/features/rewards/recording/useViewReport';
import { reportDuaView } from '@/features/rewards/recording/view-reports';
import { AzkarOfflinePill, AzkarPlayerBar, useAzkarEntryPlayback } from '@/features/azkar';
import { AzkarTextSizeControl } from '@/features/azkar/components/AzkarTextSizeControl';
import {
  buildReaderUnits,
  quranSegmentKey,
  resolveQuranVerses,
  useAzkarFontScale,
  useEntry,
  useVariationChoices,
} from '@/features/azkar/data';
import type { AzkarSegment } from '@/features/azkar/data/model';

import { DuaHisnBody } from '../components/DuaHisnBody';
import { DuaHisnReaderActions } from '../components/DuaHisnReaderActions';
import { DuaReaderPage } from '../components/DuaReaderPage';
import type { DuaPager } from '../data/category-pager';
import { duaHisnShareText } from '../data/share-text';
import { duasHref, goBackOr } from '../routes';

/**
 * A Hisn dua in Duas (screens/, #DuaHisnDetailAudio; ADR 0091 decision 11, ADR 0092 decision 3). It shows the Azkar
 * entry's text the way the Azkar reader does, with no counter, no source line and no details link. It pages within its
 * Duas category (`pager`). The favourite is the Azkar favourite of the entry. The recording plays through the public
 * Azkar playback API: download and play sit in the actions row, the player bar shows while it plays, and the offline
 * pill replaces play when the recording needs the network. An entry with no recording draws none of these.
 */
export function DuaHisnDetailScreen({
  entryKey,
  pager,
  title,
  testID = 'screen-dua-hisn-detail',
}: {
  entryKey: string;
  pager: DuaPager;
  title: string;
  testID?: string;
}) {
  const { t } = useTranslation();
  useViewReport(entryKey, () => reportDuaView(entryKey));
  const locale = useLocale();
  const { choices, choose } = useVariationChoices();
  const entry = useEntry(entryKey, choices);
  const [fontScale, setFontScale] = useAzkarFontScale();
  const [textSizeOpen, setTextSizeOpen] = useState(false);

  const units = useMemo(
    () =>
      entry === undefined
        ? []
        : buildReaderUnits(entry.entry.entryKey, entry.items, locale, {
            variations: entry.variations,
            activeVariation: entry.activeVariation,
          }),
    [entry, locale],
  );

  const playback = useAzkarEntryPlayback({ entryKey, units, title });

  // Quran segments resolve from `verses` once per entry, as the Azkar reader does; nothing here reads SQL per render.
  const quranVerses = useMemo<ReadonlyMap<string, readonly string[]>>(() => {
    try {
      const { executor } = openContentDb();
      return resolveQuranVerses(
        executor,
        units.flatMap((unit) => [...unit.preface, ...unit.body, ...unit.afterword]),
      );
    } catch {
      return new Map();
    }
  }, [units]);

  if (entry === undefined) {
    return <DuaReaderPage fraction={0} onClose={() => goBackOr(duasHref.home)} progressText="" testID={testID} title={title} />;
  }

  const progressText = t('duas.detail.progress', {
    current: formatNumber(pager.position, locale),
    total: formatNumber(pager.total, locale),
  });
  const fraction = pager.total === 0 ? 0 : pager.position / pager.total;

  const onShare = () => {
    const resolveQuran = (segment: AzkarSegment) => quranVerses.get(quranSegmentKey(segment)) ?? [];
    const items = units.flatMap((unit) => [...unit.preface, ...unit.body, ...unit.afterword]);
    void Share.share({ message: duaHisnShareText(items, resolveQuran) });
  };

  const hasStatus = playback.bar !== null || playback.offline;

  return (
    <DuaReaderPage
      actions={
        <DuaHisnReaderActions
          entryKey={entryKey}
          onShare={onShare}
          onTextSize={() => setTextSizeOpen((open) => !open)}
          playControl={playback.playControl}
          recording={playback.recording}
          textSizeOpen={textSizeOpen}
        />
      }
      fraction={fraction}
      onClose={() => goBackOr(duasHref.home)}
      pager={pager}
      progressText={progressText}
      status={
        hasStatus ? (
          <>
            {playback.bar === null ? null : <AzkarPlayerBar {...playback.bar} testID="dua-hisn-player-bar" />}
            {playback.offline ? <AzkarOfflinePill testID="dua-hisn-offline" /> : null}
          </>
        ) : null
      }
      testID={testID}
      textSize={textSizeOpen ? <AzkarTextSizeControl onChange={setFontScale} value={fontScale} /> : null}
      title={title}
    >
      <DuaHisnBody
        fontScale={fontScale}
        onChooseVariation={(variationKey) => choose(entryKey, variationKey)}
        quranVerses={quranVerses}
        units={units}
      />
    </DuaReaderPage>
  );
}
