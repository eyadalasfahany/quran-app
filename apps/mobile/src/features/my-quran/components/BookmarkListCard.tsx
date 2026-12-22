import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { deleteBookmark, type UserStore } from '@/features/library/data';
import { EmptyState, Icon, IconButton } from '@/shared/ui';
import { chapterDisplayName } from '@/features/reader/data/chapters';

import type { SavedBookmarkItem } from '../data/saved-items';
import { SavedVerseRow } from './SavedVerseRow';

const BOOKMARK_ICON = { ios: 'bookmark', android: 'bookmark' } as const;
const BOOKMARK_FILL_ICON = { ios: 'bookmark.fill', android: 'bookmark_added' } as const;
const TRASH_ICON = { ios: 'trash', android: 'delete' } as const;

/**
 * The bookmarked ayahs, newest first (ADR 0136): one row per bookmark, with the ayah's place under it (#MyQuran).
 * Tapping a row opens the reader there; each row's trailing button removes that bookmark only. With none, the tab
 * draws the #EmptyMyQuran state. Rows are plain items in the parent ScrollView, like the highlights list. After a removal
 * `onRemoved` gets the row's id and reference, so the screen can offer an undo.
 */
export function BookmarkListCard({
  items,
  onOpenVerse,
  onOpenMushaf,
  onRemoved,
  store,
  testID = 'bookmark-list',
}: {
  items: readonly SavedBookmarkItem[];
  onOpenVerse: (verseKey: string) => void;
  onOpenMushaf: () => void;
  onRemoved?: (removed: { id: string; reference: string }) => void;
  store?: UserStore;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();

  if (items.length === 0) {
    return (
      <EmptyState
        action={{ label: t('myQuran.empty.bookmarks.action'), onPress: onOpenMushaf }}
        body={t('myQuran.empty.bookmarks.body')}
        icon={BOOKMARK_ICON}
        testID={`${testID}-empty`}
        title={t('myQuran.empty.bookmarks.title')}
      />
    );
  }

  const remove = (id: string, reference: string) => {
    try {
      deleteBookmark(id, store);
      onRemoved?.({ id, reference });
    } catch {
      // The live query restores the stored state.
    }
  };

  return (
    <>
      {items.map(({ row, verse, chapter }) => {
        const surah = chapter === undefined ? verse.verseKey : chapterDisplayName(chapter, locale);
        const reference = t('myQuran.reference', { ayah: formatNumber(verse.verseNumber, locale), surah });
        const subtitle = t('myQuran.place', { juz: formatNumber(verse.juz, locale), page: formatNumber(verse.page, locale) });

        return (
          <SavedVerseRow
            key={row.id}
            leading={<Icon color={theme.colors.brand} name={BOOKMARK_FILL_ICON} size={theme.size.icon} />}
            onPress={() => onOpenVerse(verse.verseKey)}
            subtitle={subtitle}
            testID={`${testID}-row-${row.id}`}
            title={reference}
            trailing={
              <IconButton
                icon={TRASH_ICON}
                iconSize={20}
                label={t('myQuran.removeBookmarkNamed', { reference })}
                onPress={() => remove(row.id, reference)}
                testID={`${testID}-remove-${row.id}`}
                tone="muted"
              />
            }
          />
        );
      })}
    </>
  );
}
