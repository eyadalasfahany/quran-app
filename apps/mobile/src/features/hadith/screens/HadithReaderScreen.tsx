import { router } from 'expo-router';
import type { ReactElement } from 'react';
import { View } from 'react-native';

import { useContentDb } from '@/core/db/content/open';
import { ContentColumn } from '@/core/layout';
import { goBackOr } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { useViewReport } from '@/features/rewards/recording/useViewReport';
import { reportHadithView } from '@/features/rewards/recording/view-reports';
import { SceneBand, Screen } from '@/shared/ui';
import { useAzkarFontScale } from '@/features/azkar/data/hooks';

import { HadithBrowseFallback } from '../components/HadithBrowseFallback';
import { HadithReaderContent } from '../components/HadithReaderContent';
import { useEnsureHadithExplanations, useHadithCollection, useHadithExplanations, useHadithReader } from '../hooks';
import { useHadithReaderActions } from '../reader-actions';
import { hadithHref } from '../routes';

/** One hadith: the reader with its previous and next, the explanations and the actions. */
export function HadithReaderScreen({
  slug,
  hadithNumber,
  testID = 'screen-hadith-reader',
}: {
  slug: string;
  hadithNumber: string;
  testID?: string;
}) {
  const theme = useTheme();
  // One reading size for dhikr, dua and hadith (ADR 0149): the Azkar setting, read here and written by the «Aa» control.
  const [fontScale, setFontScale] = useAzkarFontScale();
  useEnsureHadithExplanations();
  const { ready } = useContentDb();
  const data = useHadithReader(slug, hadithNumber);
  const explanations = useHadithExplanations(slug, data?.hadith.hadithNumber ?? '');
  const totalHadith = useHadithCollection(slug)?.totalHadith ?? null;
  const actions = useHadithReaderActions(slug, data, hadithNumber);
  const shownNumber = data?.hadith.hadithNumber ?? null;
  useViewReport(shownNumber === null ? null : `${slug}:${shownNumber}`, () => {
    if (shownNumber !== null) {
      reportHadithView(slug, shownNumber);
    }
  });

  const back = () => goBackOr(hadithHref.collection(slug));

  const go = (ref: { hadithNumber: string } | null) => {
    if (ref !== null) {
      router.replace(hadithHref.reader(slug, ref.hadithNumber));
    }
  };

  let body: ReactElement;
  if (!ready) {
    body = <HadithBrowseFallback kind="loading" onBack={back} />;
  } else if (data === undefined) {
    body = <HadithBrowseFallback kind="notFound" onBack={back} />;
  } else {
    body = (
      <HadithReaderContent
        data={data}
        explanations={explanations}
        onBack={back}
        onCopy={actions.onCopy}
        onNext={() => go(data.next)}
        onPrevious={() => go(data.previous)}
        onShare={actions.onShare}
        fontScale={fontScale}
        onFontScale={setFontScale}
        onToggleSave={actions.onToggleSave}
        saved={actions.saved}
        showHeader
        totalHadith={totalHadith}
      />
    );
  }

  return (
    <Screen testID={testID}>
      <SceneBand />
      <ContentColumn gutter={theme.size.gutterHome}>
        <View style={{ flex: 1 }}>{body}</View>
      </ContentColumn>
    </Screen>
  );
}
