import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatPercent } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import type { ViewMode } from '@/core/storage/view-mode';
import { useTheme } from '@/core/theme';
import { ArchTile, CollectionCover, Icon, UiText, useContrastColors, V2ProgressBar } from '@/shared/ui';

import { formatPackSizeMb } from '../format';
import { collectionAuthor, collectionTitle, coverTitle } from '../titles';
import { collectionSummary } from '../counts';

import { CollectionDownloadButton, type CollectionDownloadState } from './CollectionDownloadButton';
import { HadithOfflinePill } from './HadithOfflinePill';

const CHEVRON = { ios: 'chevron.right', android: 'chevron_right' } as const;
const CHEVRON_SIZE = 16;

export type CollectionRowData = {
  slug: string | null; // null: not installed and the slug is unknown (Open question 1), draws the neutral cover
  number: number;
  titleAr: string | null;
  titleEn: string | null;
  authorAr: string | null;
  authorEn: string | null;
  totalHadith: number | null; // null until installed
  booksCount: number | null;
  soleBook: boolean; // true: counts read «٤٢ حديثًا · كتاب واحد»
};

/**
 * A collection in the index (frame HadithHomeV2): a tile in the grid, a row in the list. A thin wrapper on ArchTile: the
 * body opens the collection, the download control is the tile's action, and the status, author, failure and progress
 * are its footer. A failed row keeps its retry as the action, so no two buttons are nested.
 */
export function CollectionRow({
  collection,
  state,
  mode = 'list',
  onPress,
  onDownload,
  onCancel,
  onRetry,
  testID = 'collection-row',
}: {
  collection: CollectionRowData;
  state: CollectionDownloadState;
  mode?: ViewMode;
  onPress: () => void;
  onDownload: () => void;
  onCancel: () => void;
  onRetry: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const colors = useContrastColors();
  const grid = mode === 'grid';
  const align = grid ? 'center' : undefined;
  const title = collectionTitle(collection, locale, t);
  const author = collectionAuthor(collection, locale);
  const dimmed = state.kind === 'available' && state.offline;
  const cover = <CollectionCover size={grid ? 'tile' : 'list'} slug={collection.slug} testID={`${testID}-cover`} title={coverTitle(collection, locale)} />;

  let status: string | null = null;
  if (state.kind === 'installed') {
    status =
      collection.totalHadith !== null && collection.booksCount !== null
        ? collectionSummary(collection.totalHadith, collection.booksCount, collection.soleBook, locale, t)
        : null;
  } else if (state.kind === 'available') {
    status = t('ui.download.size', { size: formatPackSizeMb(state.sizeBytes, locale) });
  } else if (state.kind === 'waiting') {
    status = t('hadith.download.waitingWifi');
  } else if (state.kind === 'downloading') {
    const percent = formatPercent(Math.round(Math.min(1, Math.max(0, state.progress)) * 100), locale);
    status = t('hadith.download.progress', { percent });
  }

  const footer = (
    <View style={{ alignItems: grid ? 'center' : 'stretch', gap: theme.space[1] }}>
      {author !== null ? (
        <UiText align={align} testID={`${testID}-author`} tone="muted" variant="caption">
          {author}
        </UiText>
      ) : null}
      {state.kind === 'downloading' ? (
        <V2ProgressBar height={theme.size.progressHeight} progress={state.progress} testID={`${testID}-progress`} />
      ) : null}
      {status !== null ? (
        <UiText align={align} testID={`${testID}-status`} tone="muted" variant="label" weight={400}>
          {status}
        </UiText>
      ) : null}
      {dimmed ? <HadithOfflinePill testID={`${testID}-offline`} /> : null}
      {state.kind === 'failed' ? (
        <UiText align={align} testID={`${testID}-failed`} tone="danger" variant="label" weight={400}>
          {t('ui.download.failed')}
        </UiText>
      ) : null}
    </View>
  );

  const button = (
    <CollectionDownloadButton
      collectionTitle={title}
      onCancel={onCancel}
      onDownload={onDownload}
      onRetry={onRetry}
      state={state}
      testID={`${testID}-download`}
    />
  );
  // An installed collection draws its chevron in the list only; a grid tile has no action. Every other state keeps the
  // download control, centred by its wrapper (the pill sets its own alignSelf to the start).
  let action: ReactNode = (
    <View style={{ alignSelf: 'center' }} testID={`${testID}-trailing`}>
      {button}
    </View>
  );
  if (state.kind === 'installed') {
    action = grid ? undefined : <Icon color={colors.inkMuted} mirrorInRtl name={CHEVRON} size={CHEVRON_SIZE} testID={`${testID}-chevron`} />;
  }

  const headingLabel = [title, author].filter((part): part is string => part !== null).join(', ');
  const bodyLabel = [title, author, status].filter((part): part is string => part !== null && part !== '').join(', ');

  return (
    <ArchTile
      accessibilityLabel={state.kind === 'failed' ? headingLabel : bodyLabel}
      action={action}
      cover={cover}
      dimmed={dimmed}
      footer={footer}
      mode={mode}
      number={collection.number}
      onPress={onPress}
      testID={testID}
      title={title}
    />
  );
}
