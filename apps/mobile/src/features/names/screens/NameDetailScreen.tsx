import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { openContentDb } from '@/core/db/content/open';
import { formatNumber, useLocale } from '@/core/i18n';
import { ContentColumn } from '@/core/layout';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { useSideClear } from '@/core/layout/useSideClear';
import { useTheme } from '@/core/theme';
import { Screen } from '@/shared/ui';
import { useOpenHadith } from '@/features/hadith/hooks/useOpenHadith';
import { IndexHero } from '@/shared/ui/IndexHero';

import { NameHero } from '../components/NameHero';
import { NameMeaningCard } from '../components/NameMeaningCard';
import { NamePager } from '../components/NamePager';
import { NameReferenceRow } from '../components/NameReferenceRow';
import { NameSourceBlock } from '../components/NameSourceBlock';
import { NamesUnavailableState } from '../components/NamesUnavailableState';
import { neighbourSlugs } from '../data/content-repository';
import { useNameDetail, useNamesAvailable, useNamesSummaries } from '../data/hooks';
import { namesSourceHadith } from '../data/source-hadith';
import { goBackOr, namesHref } from '../routes';
import { useEffect } from 'react';
import { reportOncePerDay } from '@/features/rewards/recording/buffer';
import { METRIC_PREFIXES, metricId } from '@/features/rewards/data/metrics';

/** One name (frame «AsmaaDetailV2»): the name in the arch with bookmark and share, its explanation in full, its source card, and previous/next. */
export function NameDetailScreen({ slug, testID = 'screen-name-detail' }: { slug: string; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const sideClear = useSideClear();
  const locale = useLocale();
  const available = useNamesAvailable();
  const detail = useNameDetail(slug);
  const openHadith = useOpenHadith();
  const total = useNamesSummaries().length;
  const hasDetail = available && detail !== null;
  useEffect(() => {
    if (hasDetail) {
      reportOncePerDay(metricId(METRIC_PREFIXES.name, slug));
    }
  }, [hasDetail, slug]);
  const back = () => goBackOr(namesHref.home);

  if (!available || !detail) {
    return (
      <Screen railInset={false} sideInsets={false} testID={testID} topInset={false}>
        <IndexHero onBack={back} testID="name-hero-scene" />
        <View style={[sideClear, { flex: 1 }]}>
          <ContentColumn gutter={theme.size.gutterHome}>{available ? null : <NamesUnavailableState />}</ContentColumn>
        </View>
      </Screen>
    );
  }

  const { executor } = openContentDb();
  const neighbours = neighbourSlugs(executor, detail.position);
  const sourceHadith = namesSourceHadith(detail.list.listSlug);

  return (
    <Screen railInset={false} sideInsets={false} testID={testID} topInset={false}>
      <ScrollView {...HIDDEN_SCROLL_INDICATORS} contentContainerStyle={{ paddingBottom: theme.space[8] }}>
        <IndexHero
          archTop={77}
          caption={t('names.detail.position', { n: formatNumber(detail.position, locale), total: formatNumber(total, locale) })}
          // Bookmark and share are hidden for now (developer, 15 Dec 2026); NameActions is kept for their return.
          lastRead={<NameHero nameAr={detail.nameAr} position={detail.position} />}
          onBack={back}
          testID="name-hero-scene"
        />
        <View style={sideClear}>
          <ContentColumn gutter={theme.size.gutterHome}>
            <View style={{ gap: 14 }}>
              {detail.meaning ? <NameMeaningCard text={detail.meaning.text} /> : null}
              <NameSourceBlock
                meaningSource={detail.meaning?.sourceName ?? null}
                note={detail.sourceNote}
                onSourcePress={sourceHadith && (() => openHadith(sourceHadith.collection, sourceHadith.hadithNumber))}
                sourceLabel={detail.list.sourceLabelAr}
              />
              {detail.references.map((reference) => (
                <NameReferenceRow key={reference.verseKey} onPress={() => router.push(`/read/${reference.verseKey}`)} reference={reference} />
              ))}
              <NamePager
                hasNext={neighbours.next !== null}
                hasPrevious={neighbours.previous !== null}
                onNext={() => neighbours.next && router.replace(namesHref.detail(neighbours.next))}
                onPrevious={() => neighbours.previous && router.replace(namesHref.detail(neighbours.previous))}
              />
            </View>
          </ContentColumn>
        </View>
      </ScrollView>
    </Screen>
  );
}
