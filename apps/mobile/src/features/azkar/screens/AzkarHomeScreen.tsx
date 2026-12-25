import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { useContentDb } from '@/core/db/content/open';
import { formatNumber, useLocale } from '@/core/i18n';
import { ContentColumn, WIDE_COLUMN_MAX_WIDTH } from '@/core/layout';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { storageKeys } from '@/core/storage/mmkv';
import { useViewMode } from '@/core/storage/useViewMode';
import { useSideClear } from '@/core/layout/useSideClear';
import { useTheme } from '@/core/theme';
import {
  ArchTile,
  ArchTileGrid,
  EmptyState,
  IconButton,
  IndexHero,
  Screen,
  SearchPill,
  V2ListGroup,
  ViewModeSwitch,
} from '@/shared/ui';
import { DiscoverTipCard } from '@/features/discover/components/DiscoverTipCard';

import { AzkarArchPanel } from '../components/AzkarArchPanel';
import { AzkarHomeSkeleton } from '../components/AzkarHomeSkeleton';
import { AzkarSectionTitle } from '../components/AzkarSectionTitle';
import { AzkarSessionRow } from '../components/AzkarSessionRow';
import { categoryUnitProgress } from '../data/arch-state';
import { useAzkarNow } from '../data/azkar-clock';
import {
  useAzkarAvailable,
  useAzkarCategories,
  useAzkarProgressSummaries,
} from '../data/hooks';
import { useAzkarArchState } from '../data/use-azkar-arch-state';
import { useTimeOfDayAzkarCategory } from '../data/use-time-of-day';
import type { AzkarCategoryListItem } from '../data/model';
import { azkarHref, goBackOr } from '../routes';

const BOOKMARK = { ios: 'bookmark', android: 'bookmark' } as const;
const BELL = { ios: 'bell', android: 'notifications' } as const;
const DOWNLOADS = { ios: 'arrow.down.circle', android: 'download' } as const;
/** Half of the arch's block, eyebrow to button, so it stays in the middle of an iPad's larger arch. */
const ARCH_CONTENT_HALF = 98;
const UNAVAILABLE_ICON = { ios: 'book.closed', android: 'book' } as const;

/**
 * Azkar home (ADR 0149, frame «AzkarHomeV2»): the index arch with the session in progress, this time of day's session or
 * its check; the search pill; the day's sessions as an arch-numbered list; the browse topics as a grid or a list. Without
 * Azkar content it shows the unavailable state (ADR 0017: no dead ends).
 */
export function AzkarHomeScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const sideClear = useSideClear();
  const locale = useLocale();
  const { ready } = useContentDb();
  const available = useAzkarAvailable();
  const categories = useAzkarCategories(locale);
  const summaries = useAzkarProgressSummaries();
  const archState = useAzkarArchState(locale);
  const [viewMode, setViewMode] = useViewMode(storageKeys.azkarViewMode);
  const now = useAzkarNow();
  const current = useTimeOfDayAzkarCategory();

  const sessions = categories.filter((category) => category.kind === 'session');
  const browse = categories.filter((category) => category.kind === 'browse');

  const openArch = () => {
    if (!archState) {
      return;
    }
    if (archState.categoryId) {
      router.push(azkarHref.read(archState.categoryId));
    } else if (archState.entryKey) {
      router.push(azkarHref.entry(archState.entryKey));
    }
  };

  const progressOf = (category: AzkarCategoryListItem) => categoryUnitProgress(category, summaries, now);

  const sessionSubtitle = (category: AzkarCategoryListItem, completed: number, total: number, progressText: string) => {
    if (total > 0 && completed >= total) {
      return t('azkar.browse.sessionDone');
    }
    if (completed > 0) {
      return progressText;
    }
    return t('azkar.browse.topicCount', { count: category.unitCount, number: formatNumber(category.unitCount, locale) });
  };

  const content = (
    <>
      <View style={{ marginTop: theme.space[2] }}>
        <AzkarSectionTitle title={t('azkar.browse.sessionHeading')} testID="azkar-session-heading" />
      </View>
      <V2ListGroup testID="azkar-session-list">
        {sessions.map((category, index) => {
          const { completed, total } = progressOf(category);
          const progressText = t('azkar.reader.progress', {
            current: formatNumber(completed, locale),
            total: formatNumber(total, locale),
          });
          return (
            <AzkarSessionRow
              completed={total > 0 && completed >= total}
              current={category.id === current}
              fraction={total === 0 ? 0 : completed / total}
              key={category.id}
              number={index + 1}
              onPress={() => router.push(azkarHref.category(category.id))}
              progressText={progressText}
              subtitle={sessionSubtitle(category, completed, total, progressText)}
              testID={`azkar-session-${category.id}`}
              title={t(`azkar.sessions.${category.id}` as never)}
            />
          );
        })}
      </V2ListGroup>
      <View style={{ marginTop: theme.space[2] }}>
        <AzkarSectionTitle title={t('azkar.browse.topicsHeading')} testID="azkar-topics-heading" />
      </View>
      <ViewModeSwitch mode={viewMode} onChange={setViewMode} testID="azkar-view-switch" />
      <ArchTileGrid
        items={browse}
        keyOf={(category) => category.id}
        mode={viewMode}
        renderItem={(category, index) => {
          const countText = t('azkar.browse.topicCount', {
            count: category.unitCount,
            number: formatNumber(category.unitCount, locale),
          });
          const title = t(`azkar.categories.${category.id}` as never);
          return (
            <ArchTile
              accessibilityLabel={t('common.a11yPair', { label: title, title: countText })}
              meta={countText}
              mode={viewMode}
              number={index + 1}
              onPress={() => router.push(azkarHref.category(category.id))}
              testID={`azkar-topic-${category.id}`}
              title={title}
            />
          );
        }}
        testID="azkar-topic-grid"
      />
    </>
  );

  return (
    <Screen railInset={false} sideInsets={false} testID="screen-azkar-home" topInset={false}>
      <ScrollView {...HIDDEN_SCROLL_INDICATORS} contentContainerStyle={{ paddingBottom: theme.space[8] }}>
        <IndexHero
          archTop={77}
          contentHalfHeight={ARCH_CONTENT_HALF}
          lastRead={archState ? <AzkarArchPanel onPress={openArch} state={archState} /> : undefined}
          onBack={() => goBackOr(azkarHref.homeTab)}
          rowMaxWidth={WIDE_COLUMN_MAX_WIDTH}
          testID="azkar-home-hero"
          title={t('azkar.browse.title')}
          trailing={
            available ? (
              <>
                <IconButton
                  icon={BOOKMARK}
                  label={t('azkar.browse.favourites')}
                  onPress={() => router.push(azkarHref.favorites)}
                  testID="azkar-home-favorites"
                  variant="raised"
                />
                <IconButton
                  icon={BELL}
                  label={t('azkar.reminders.title')}
                  onPress={() => router.push(azkarHref.reminders())}
                  testID="azkar-home-reminders"
                  variant="raised"
                />
                {/* Always shown when Azkar is available: checking downloadAllowed per recording would scan content.db on every home visit. */}
                <IconButton
                  icon={DOWNLOADS}
                  label={t('azkar.home.downloads')}
                  onPress={() => router.push(azkarHref.downloads)}
                  testID="azkar-home-downloads"
                  variant="raised"
                />
              </>
            ) : undefined
          }
        />
        <View style={sideClear}>
          <ContentColumn gutter={theme.size.gutterHome} maxWidth={WIDE_COLUMN_MAX_WIDTH}>
            <View style={{ gap: theme.space[3] }}>
              {available ? (
                <SearchPill label={t('azkar.search.placeholder')} onPress={() => router.push(azkarHref.search)} testID="azkar-home-search" />
              ) : null}
              {/* The Discover tour's azkar step (ADR 0053): a count in any session completes it. */}
              <DiscoverTipCard id="worship.azkar" />
              {!ready ? <AzkarHomeSkeleton /> : null}
              {ready && !available ? (
                <EmptyState body={t('azkar.unavailable.body')} icon={UNAVAILABLE_ICON} testID="azkar-unavailable" title={t('azkar.unavailable.title')} />
              ) : null}
              {ready && available ? content : null}
            </View>
          </ContentColumn>
        </View>
      </ScrollView>
    </Screen>
  );
}
