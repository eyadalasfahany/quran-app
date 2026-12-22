import { Share, View } from 'react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { openContentDb } from '@/core/db/content/open';
import { formatNumber, useLocale } from '@/core/i18n';
import { ContentColumn } from '@/core/layout';
import { useTheme } from '@/core/theme';
import { useViewReport } from '@/features/rewards/recording/useViewReport';
import { reportDuaView } from '@/features/rewards/recording/view-reports';
import { Screen } from '@/shared/ui';
import { AzkarReaderTopBar } from '@/features/azkar/components/AzkarReaderTopBar';
import { AzkarTextSizeControl } from '@/features/azkar/components/AzkarTextSizeControl';
import { useAzkarFontScale } from '@/features/azkar/data/hooks';

import { DuaHadithBody } from '../components/DuaHadithBody';
import { DuaHadithNotes } from '../components/DuaHadithNotes';
import { DuaPagerControls } from '../components/DuaPagerControls';
import { DuaReaderActions } from '../components/DuaReaderActions';
import { DuaScrollRegion } from '../components/DuaScrollRegion';
import { type DuaPager } from '../data/category-pager';
import { neighbourPropheticDuas } from '../data/content-repository';
import { usePropheticDua, useSourcedHadith } from '../data/hooks';
import type { PropheticDuaDetail } from '../data/model';
import { duaHadithShareText } from '../data/share-text';
import { duasHref, goBackOr } from '../routes';

/** The pager of a prophetic dua opened outside a category (search, favourites): the whole list, by its neighbours. */
function listPager(dua: PropheticDuaDetail): DuaPager {
  let neighbours: { previous: string | null; next: string | null } = { previous: null, next: null };
  try {
    const { executor } = openContentDb();
    neighbours = neighbourPropheticDuas(executor, dua.position);
  } catch {
    // No content database: the pager has no neighbours.
  }
  return {
    position: dua.index,
    total: dua.total,
    previousHref: neighbours.previous === null ? null : duasHref.hadithDetail(neighbours.previous),
    nextHref: neighbours.next === null ? null : duasHref.hadithDetail(neighbours.next),
  };
}

/** The pager of an excerpt's whole hadith (ADR 0105, open question 5): one item, «١ من ١». */
const ONE_ITEM_PAGER: DuaPager = { position: 1, total: 1, previousHref: null, nextHref: null };

/**
 * Prophetic dua detail (screens/, #DuaHadithDetail). Text-only; no audio (ADR 0055 §3). Opened from a Duas category, it
 * pages within that category (`pager`, ADR 0091 decision 11) and is titled with the category's name. Opened from search
 * or favourites, it pages through the whole list. `source: 'sourced'` shows a HadeethEnc excerpt's own whole hadith
 * (ADR 0105), with a one-item pager, and closes back to the excerpt.
 */
export function DuaHadithDetailScreen({
  duaKey,
  pager,
  title,
  source = 'hadith',
  testID = 'screen-dua-hadith-detail',
}: {
  duaKey: string;
  pager?: DuaPager;
  title?: string;
  source?: 'hadith' | 'sourced';
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  useViewReport(duaKey, () => reportDuaView(duaKey));
  const locale = useLocale();
  const insets = useSafeAreaInsets();
  const prophetic = usePropheticDua(duaKey);
  const sourcedHadith = useSourcedHadith(duaKey);
  const sourced = source === 'sourced';
  const dua = sourced ? sourcedHadith : prophetic;
  const [fontScale, setFontScale] = useAzkarFontScale();
  const [textSizeOpen, setTextSizeOpen] = useState(false);

  const readingPager = useMemo<DuaPager | null>(() => {
    if (pager !== undefined) {
      return pager;
    }
    if (dua === undefined) {
      return null;
    }
    return sourced ? ONE_ITEM_PAGER : listPager(dua);
  }, [pager, dua, sourced]);

  const listTitle = title ?? t('duas.hadith.listTitle');
  const closeFallback = sourced ? duasHref.sourcedDetail(duaKey) : pager === undefined ? duasHref.hadithList : duasHref.home;

  if (dua === undefined || readingPager === null) {
    return (
      <Screen testID={testID}>
        <ContentColumn gutter={theme.size.gutterHome}>
          <AzkarReaderTopBar fraction={0} onClose={() => goBackOr(closeFallback)} progressText="" title={listTitle} />
        </ContentColumn>
      </Screen>
    );
  }

  const progressText = t('duas.hadith.progress', {
    current: formatNumber(readingPager.position, locale),
    total: formatNumber(readingPager.total, locale),
  });
  const fraction = readingPager.total === 0 ? 0 : readingPager.position / readingPager.total;
  // Each benefit is its own paragraph; the elements themselves are shown unchanged.
  const hints = dua.hints.length === 0 ? null : dua.hints.join('\n\n');

  // The share text keeps its credit lines, as before; this change touches the screen only.
  const credit = t('duas.hadith.credit', {
    number: formatNumber(Number(dua.duaKey.replace(/^hadeethenc:/, '')), locale),
  });
  const onShare = () => {
    void Share.share({
      message: duaHadithShareText({ hadeeth: dua.hadeeth, attribution: dua.attribution, credit, url: dua.sourceUrl }),
    });
  };

  return (
    <Screen testID={testID}>
      <ContentColumn gutter={theme.size.gutterHome}>
        <View style={{ flex: 1, paddingBottom: insets.bottom }}>
          <AzkarReaderTopBar
            fraction={fraction}
            onClose={() => goBackOr(closeFallback)}
            progressText={progressText}
            title={listTitle}
          />
          <DuaScrollRegion>
            <DuaHadithBody fontScale={fontScale} text={dua.hadeeth} />
            {/* Meaning and benefits only: the reference, the grade, the narrator line and every source credit are
                not shown (developer, 15 Nov 2026). The data stays in content.db and the share text. */}
            <DuaHadithNotes explanation={dua.explanation} hints={hints} />
          </DuaScrollRegion>
          <DuaReaderActions
            duaKey={dua.duaKey}
            onShare={onShare}
            onTextSize={() => setTextSizeOpen((open) => !open)}
            textSizeOpen={textSizeOpen}
          />
          {textSizeOpen ? <AzkarTextSizeControl onChange={setFontScale} value={fontScale} /> : null}
          <DuaPagerControls pager={readingPager} />
        </View>
      </ContentColumn>
    </Screen>
  );
}
