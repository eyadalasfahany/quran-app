import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useContentDb } from '@/core/db/content/open';
import { formatNumber } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import { usePlayerPalette } from '../hooks/usePlayerPalette';
import { useDoneCountsByReciter } from '../data/downloads';
import { useReciterCatalogue } from '../hooks/useReciterCatalogue';
import { useReciterAvailabilityForSurah } from '../hooks/useReciterSurahAvailability';
import { playerReciterRowState } from '../player-reciters';
import { recitationStyleKey } from '../player-view';
import { usePlayerStore } from '../playerStore';
import {
  clearPendingPackPickFor,
  pickDownloadedReciter,
  pickInstalledReciter,
} from '../reciter-playback';
import { cancelReciterPack, useReciterDownloads } from '../reciter-downloads';
import { groupRecitersByRiwayah } from '../reciter-groups';
import { joinStatusLine, matchesQuery, reciterDisplayName } from '../reciter-list';

import { PlayerReciterRow, type PlayerReciterRowState } from './PlayerReciterRow';
import { ReciterGroupHeader } from './ReciterGroupHeader';
import { PlayerScrollView } from './PlayerScrollView';

// The «القرّاء» list in the player's reciters sheet (screens/, #PlayerReciters). It composes the rows and
// wires them to the catalogue, the surah's availability and the pack downloads. Tapping an installed row selects him
// and moves playback to him at the current ayah; a download moves playback when it finishes (ADR 0062 decision 7).
// `query` keeps the reciters whose Arabic or English name matches; none matching shows the Listen tab's empty message.
export function PlayerReciterList({ query = '' }: { query?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const palette = usePlayerPalette();
  const { ready } = useContentDb();
  const chapterId = usePlayerStore((state) => state.chapterId);
  const playerReciterId = usePlayerStore((state) => state.reciterId);
  const playing = usePlayerStore((state) => state.status === 'playing');
  const { reciters, selectedId } = useReciterCatalogue(ready);
  const availability = useReciterAvailabilityForSurah(
    reciters.map((reciter) => reciter.resourceId),
    chapterId,
  );
  const downloads = useReciterDownloads((state) => state.byId);
  const doneCounts = useDoneCountsByReciter();

  const currentId = playerReciterId ?? selectedId;
  // Grouped by riwayah, as the Listen list is. The current reciter keeps his place in his own group.
  const groups = groupRecitersByRiwayah(reciters.filter((reciter) => matchesQuery(reciter, query)));

  const rows = groups.map((group) => (
    <Fragment key={group.key}>
      <ReciterGroupHeader
        color={palette.muted}
        countLabel={formatNumber(group.reciters.length, locale)}
        testID={`player-reciter-group-${group.key}`}
        title={t(`reader.mushafs.${group.key}.name`)}
      />
      {group.reciters.map((reciter, index) => {
    const isCurrent = reciter.resourceId === currentId;
    const download = downloads[reciter.resourceId];
    const state: PlayerReciterRowState = playerReciterRowState({
      availability: availability[reciter.resourceId] ?? 'unknown',
      downloading: download?.status === 'downloading',
      installed: reciter.installed,
      isCurrent,
    });
    const name = reciterDisplayName(reciter, locale, t('listen.unnamed'));
    const styleKey = recitationStyleKey(reciter.style);
    const downloaded = doneCounts[reciter.resourceId] ?? 0;

    // Status: the current reciter's «يُتلى الآن» while playing, the no-timings note, then the downloaded count.
    // A row without a pack says why it has no status beyond its download, and an unavailable row says the surah.
    const statusLabel = (() => {
      if (state === 'unavailable') {
        return t('player.reciters.unavailableForSurah');
      }
      if (state === 'downloading') {
        return t('ui.download.downloading');
      }
      if (state === 'notDownloaded') {
        return download?.status === 'failed' ? t('ui.download.failed') : t('player.reciters.notDownloaded');
      }
      return joinStatusLine([
        isCurrent && playing ? t('player.nowPlaying') : null,
        reciter.installed && !reciter.hasTimings ? t('listen.noFollow') : null,
        downloaded > 0 ? t('listen.downloadedSurahs', { count: downloaded, n: formatNumber(downloaded, locale) }) : null,
      ]);
    })();

    return (
      <PlayerReciterRow
        key={reciter.resourceId}
        name={name}
        onCancel={() => {
          clearPendingPackPickFor(reciter.resourceId);
          cancelReciterPack(reciter.resourceId);
        }}
        onDownload={() => {
          void pickDownloadedReciter(reciter.resourceId);
        }}
        onSelect={() => {
          void pickInstalledReciter(reciter.resourceId);
        }}
        playing={isCurrent && playing}
        progress={download?.status === 'downloading' ? download.progress : 0}
        showDivider={index < group.reciters.length - 1}
        state={state}
        statusLabel={statusLabel}
        styleLabel={state === 'unavailable' || styleKey === null ? null : t(styleKey)}
        testID={`player-reciter-${reciter.resourceId}`}
      />
    );
      })}
    </Fragment>
  ));

  return (
    // The sheet's host pairs this scroll with the sheet's pan: at the top, a downward drag closes the sheet.
    <PlayerScrollView
      contentContainerStyle={{ flexGrow: 1 }}
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1, minHeight: 0 }}
      testID="player-reciters"
    >
      {rows.length > 0 ? (
        rows
      ) : (
        <View style={{ gap: theme.space[1], paddingVertical: theme.space[6] }} testID="player-reciters-empty">
          <UiText align="center" variant="headline">
            {t('listen.empty.title')}
          </UiText>
          <UiText align="center" style={{ color: palette.muted }} variant="caption">
            {t('listen.empty.body')}
          </UiText>
        </View>
      )}
    </PlayerScrollView>
  );
}
