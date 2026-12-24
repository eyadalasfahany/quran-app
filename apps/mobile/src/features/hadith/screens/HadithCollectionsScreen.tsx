import { router } from 'expo-router';
import { useMemo, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { useContentDb } from '@/core/db/content/open';
import { formatNumber, useLocale } from '@/core/i18n';
import { ContentColumn, WIDE_COLUMN_MAX_WIDTH } from '@/core/layout';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { useTabRailSideInset } from '@/core/layout/TabRailContext';
import { useOnline } from '@/core/network/useOnline';
import { goBackOr } from '@/core/navigation/go-back';
import { runDeviceContentSync } from '@/core/sync';
import { storageKeys } from '@/core/storage/mmkv';
import { useViewMode } from '@/core/storage/useViewMode';
import { useTheme } from '@/core/theme';
import { ArchPanel, ArchTileGrid, IconButton, Screen, SearchPill, ViewModeSwitch } from '@/shared/ui';

import { CollectionRow } from '../components/CollectionRow';
import { HadithCoverFan, type FanCover } from '../components/HadithCoverFan';
import { HadithIndexHero } from '../components/HadithIndexHero';
import { HadithLastPlace } from '../components/HadithLastPlace';
import { HadithStateView } from '../components/HadithStateView';
import { collectionRowDataFor, orderCatalogEntries } from '../collection-row-data';
import { downloadStateFor, useHadithDownloads } from '../downloads';
import { useEnsureHadithExplanations, useHadithCatalog, useInstalledHadithCollections } from '../hooks';
import { useLastHadithPlace } from '../personal';
import { hadithHref } from '../routes';
import { coverTitle } from '../titles';

const BOOKMARK = { ios: 'bookmark', android: 'bookmark' } as const;
const DOWNLOADS = { ios: 'arrow.down.to.line', android: 'download' } as const;
// Frame HadithHomeV2New: the fan shows Muslim and Abu Dawud behind, Bukhari in front.
// The arch's block starts at 152 with a last place and at 184 with the fan, as the frames draw them.
const ARCH_TOP_LAST_PLACE = 53;
const ARCH_TOP_FAN = 85;
const FAN_SLUGS = ['muslim', 'abudawud', 'bukhari'] as const;

/**
 * The hadith index (frames HadithHomeV2 and HadithHomeV2New): the arch holds the last collection read with «أكمل القراءة», or
 * the three-cover fan when nothing is read; then search, the grid or list of collections (remembered), and each row.
 */
export function HadithCollectionsScreen({ testID = 'screen-hadith-collections' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const { ready } = useContentDb();
  const entries = useHadithCatalog();
  const installed = useInstalledHadithCollections();
  const lastPlace = useLastHadithPlace();
  const byId = useHadithDownloads((state) => state.byId);
  const online = useOnline();
  const [viewMode, setViewMode] = useViewMode(storageKeys.hadithViewMode);
  const railSide = useTabRailSideInset();
  useEnsureHadithExplanations();

  const ordered = useMemo(() => orderCatalogEntries(entries), [entries]);
  const installedByResource = useMemo(() => new Map(installed.map((collection) => [collection.resourceId, collection])), [installed]);
  // The header's downloads button targets the running download, else the first not-installed row in list order.
  const notInstalled = ordered.filter((entry) => !entry.installed);
  const runningId = ordered.find((entry) => byId[entry.resourceId]?.status === 'downloading')?.resourceId;
  const downloadsTarget = runningId ?? notInstalled[0]?.resourceId;
  const lastCollection = lastPlace === undefined ? undefined : installed.find((collection) => collection.slug === lastPlace.collectionSlug);

  const fan = FAN_SLUGS.map((slug): FanCover => {
    const entry = ordered.find((candidate) => candidate.slug === slug);
    if (entry === undefined) {
      return { slug: null, title: null };
    }
    const row = collectionRowDataFor(entry, installedByResource.get(entry.resourceId));
    return { slug, title: coverTitle(row, locale) };
  }) as [FanCover, FanCover, FanCover];

  const trailing = (
    <View style={{ flexDirection: 'row', gap: theme.space[2] }}>
      <IconButton icon={BOOKMARK} label={t('hadith.saved.title')} onPress={() => router.push(hadithHref.saved)} testID="hadith-list-saved" variant="raised" />
      {notInstalled.length > 0 && downloadsTarget !== undefined ? (
        <IconButton
          icon={DOWNLOADS}
          label={t('hadith.list.downloads')}
          onPress={() => router.push(hadithHref.downloads(downloadsTarget))}
          testID="hadith-list-downloads"
          variant="raised"
        />
      ) : null}
    </View>
  );

  const arch =
    lastPlace !== undefined && lastCollection !== undefined ? (
      <HadithLastPlace
        collection={lastCollection}
        hadithNumber={lastPlace.hadithNumber}
        onContinue={() => router.push(hadithHref.reader(lastPlace.collectionSlug, lastPlace.hadithNumber))}
      />
    ) : (
      <ArchPanel
        cover={<HadithCoverFan covers={fan} />}
        notes={[t('hadith.list.collections', { count: ordered.length, number: formatNumber(ordered.length, locale) })]}
        title={t('hadith.title')}
        titleIsHeader
        titleSize={40}
      />
    );

  let body: ReactElement;
  if (!ready) {
    body = <HadithStateView kind="loading" />;
  } else if (ordered.length === 0) {
    body = online ? (
      <HadithStateView kind="error" onAction={() => void runDeviceContentSync()} />
    ) : (
      <HadithStateView kind="offlineEmpty" />
    );
  } else {
    body = (
      <ArchTileGrid
        items={ordered}
        keyOf={(entry) => `${entry.resourceId}`}
        mode={viewMode}
        renderItem={(entry) => {
          const collection = collectionRowDataFor(entry, installedByResource.get(entry.resourceId));
          const state = downloadStateFor(entry.resourceId, entry.installed, entry.packSizeBytes, !online, byId);
          const id = entry.resourceId;
          return (
            <CollectionRow
              collection={collection}
              mode={viewMode}
              onCancel={() => useHadithDownloads.getState().cancel(id)}
              onDownload={() => router.push(hadithHref.downloads(id))}
              onPress={() => {
                if (state.kind === 'installed' && collection.slug !== null) {
                  router.push(hadithHref.collection(collection.slug));
                }
              }}
              onRetry={() => {
                void useHadithDownloads.getState().start(id);
              }}
              state={state}
              testID={`hadith-collection-row-${id}`}
            />
          );
        }}
        testID="hadith-collection-grid"
      />
    );
  }

  return (
    <Screen railInset={false} testID={testID} topInset={false}>
      <ScrollView {...HIDDEN_SCROLL_INDICATORS} contentContainerStyle={{ paddingBottom: theme.space[8] }}>
        <HadithIndexHero
          archTop={lastPlace !== undefined && lastCollection !== undefined ? ARCH_TOP_LAST_PLACE : ARCH_TOP_FAN}
          lastRead={arch}
          onBack={() => goBackOr(hadithHref.homeTab)}
          testID="hadith-hero"
          title={lastPlace !== undefined && lastCollection !== undefined ? t('hadith.title') : undefined}
          trailing={trailing}
        />
        <View style={{ paddingStart: railSide }}>
          <ContentColumn gutter={theme.size.gutterHome} maxWidth={WIDE_COLUMN_MAX_WIDTH}>
            <View style={{ gap: 12 }}>
              <SearchPill label={t('hadith.search.placeholder')} onPress={() => router.push(hadithHref.search)} testID="hadith-list-search" />
              {ready && ordered.length > 0 ? (
                <ViewModeSwitch mode={viewMode} onChange={setViewMode} testID="hadith-view-switch" />
              ) : null}
              {body}
            </View>
          </ContentColumn>
        </View>
      </ScrollView>
    </Screen>
  );
}
