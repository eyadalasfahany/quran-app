import { type Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { openContentDb, useContentDb } from '@/core/db/content/open';
import { SectionScreen, useTabBarScrollHandlers, useTabContentBottom } from '@/core/layout';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { useTheme } from '@/core/theme';
import { SavedHadithList } from '@/features/hadith/components/SavedHadithList';
import { hadithHref } from '@/features/hadith/routes';
import { savedItemHref } from '@/features/hadith/saved-row-data';
import { restoreBookmark, useAllHighlights, useAllNotes, useBookmarks } from '@/features/library/data';
import { useHomeWird } from '@/features/home/hooks/useHomeWird';
import { KhatmaSummaryCard } from '@/features/khatma/components/KhatmaSummaryCard';
import { IconButton, UndoBar } from '@/shared/ui';
import { DiscoverTipCard } from '@/features/discover/components/DiscoverTipCard';

import { BookmarkKindTabs, type BookmarkKind } from '../components/BookmarkKindTabs';
import { BookmarkListCard } from '../components/BookmarkListCard';
import { HighlightListCard } from '../components/HighlightListCard';
import { MyQuranDashboard } from '../components/MyQuranDashboard';
import { MyQuranTabs, type MyQuranTab } from '../components/MyQuranTabs';
import { NoteListCard } from '../components/NoteListCard';
import type { OtherActivityKey } from '../components/OtherActivityList';
import {
  resolveSavedVerses,
  type SavedBookmarkItem,
  type SavedHighlightItem,
  type SavedNoteItem,
} from '../data/saved-items';

const SETTINGS_ICON = { ios: 'gearshape', android: 'settings' } as const;

/** Where each «في بقية التطبيق» row opens. */
const ACTIVITY_HREF: Record<OtherActivityKey, Href> = {
  listen: '/listen' as Href,
  azkar: '/azkar' as Href,
  sibha: '/sibha' as Href,
  hadith: hadithHref.home,
  duas: '/duas' as Href,
};

/**
 * «مصحفي» (#MyQuran): the reader's dashboard («لوحتي», opened first), then the bookmarks, highlights, notes and khatma
 * under the same chips. Local-only (ADR 0027): no sign-in banner.
 */
export function MyQuranScreen({ testID = 'screen-my-quran' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const bottom = useTabContentBottom();
  const tabScroll = useTabBarScrollHandlers();
  const { ready } = useContentDb();
  const bookmarks = useBookmarks();
  const highlights = useAllHighlights();
  const notes = useAllNotes();
  const [activeTab, setActiveTab] = useState<MyQuranTab>('dashboard');
  const [bookmarkKind, setBookmarkKind] = useState<BookmarkKind>('quran');
  // The last bookmark removed, offered back for a few seconds. A second removal replaces it (a new seq remounts the bar).
  const [removed, setRemoved] = useState<{ id: string; reference: string; seq: number } | null>(null);

  // Leaving the screen closes the undo bar.
  useFocusEffect(
    useCallback(
      () => () => {
        setRemoved(null);
      },
      [],
    ),
  );

  const undoRemoval = () => {
    if (removed) {
      try {
        restoreBookmark(removed.id);
      } catch {
        // The live query shows the stored state.
      }
    }
    setRemoved(null);
  };
  const wird = useHomeWird();

  // Joins wait for the content database; until then every tab draws its empty state. The try/catch
  // mirrors IndexScreen: under Jest openContentDb throws, and the tabs draw their empty states.
  const { bookmarkItems, highlightItems, noteItems } = useMemo(() => {
    const empty: {
      bookmarkItems: SavedBookmarkItem[];
      highlightItems: SavedHighlightItem[];
      noteItems: SavedNoteItem[];
    } = { bookmarkItems: [], highlightItems: [], noteItems: [] };
    if (!ready) {
      return empty;
    }
    let executor;
    try {
      executor = openContentDb().executor;
    } catch {
      return empty;
    }
    return {
      bookmarkItems: resolveSavedVerses(executor, bookmarks.data),
      highlightItems: resolveSavedVerses(executor, highlights.data),
      noteItems: resolveSavedVerses(executor, notes.data),
    };
  }, [bookmarks.data, highlights.data, notes.data, ready]);

  const openVerse = (verseKey: string) => router.push(`/read/${verseKey}` as Href);
  const editNote = (verseKey: string) => router.push(`/ayah/${verseKey}` as Href);
  const openMushaf = () => router.navigate('/(main)/(mushaf)' as Href);

  return (
    <SectionScreen
      gutter={theme.space[5]}
      testID={testID}
      title={t('tabs.myQuran')}
      trailing={
        <IconButton
          icon={SETTINGS_ICON}
          label={t('settings.title')}
          onPress={() => router.push('/settings' as Href)}
          testID="my-quran-settings"
          variant="raised"
        />
      }
    >
      {/* The Discover tour's My Mushaf step (ADR 0053): «التالي» completes it. */}
      <DiscoverTipCard id="my-quran" />
      <MyQuranTabs onChange={setActiveTab} value={activeTab} />
      <ScrollView
        {...HIDDEN_SCROLL_INDICATORS}
        contentContainerStyle={{ gap: theme.space[3], paddingBottom: bottom + theme.space[4] }}
        style={{ flex: 1 }}
        testID={`${testID}-list`}
        {...tabScroll}
      >
        {activeTab === 'dashboard' ? (
          <MyQuranDashboard
            onOpenActivity={(key) => router.push(ACTIVITY_HREF[key])}
            onOpenKhatma={() => router.push('/khatma' as Href)}
            onOpenMushaf={openMushaf}
            onOpenQuiz={() => router.push('/quiz' as Href)}
            onOpenRewards={() => router.push('/rewards' as Href)}
            onOpenStreak={() => router.push('/rewards/streak' as Href)}
          />
        ) : null}
        {activeTab === 'bookmarks' ? (
          <BookmarkKindTabs
            count={bookmarkKind === 'quran' ? bookmarkItems.length : undefined}
            onChange={setBookmarkKind}
            value={bookmarkKind}
          />
        ) : null}
        {activeTab === 'bookmarks' && bookmarkKind === 'quran' ? (
          <BookmarkListCard
            items={bookmarkItems}
            onOpenMushaf={openMushaf}
            onOpenVerse={openVerse}
            onRemoved={(next) => setRemoved((previous) => ({ ...next, seq: (previous?.seq ?? 0) + 1 }))}
          />
        ) : null}
        {activeTab === 'bookmarks' && bookmarkKind === 'hadith' ? (
          <SavedHadithList
            onEmptyAction={() => router.push(hadithHref.home)}
            onOpen={(item) => router.push(savedItemHref(item))}
            testID="my-quran-saved-hadith"
          />
        ) : null}
        {activeTab === 'highlights' ? (
          <HighlightListCard items={highlightItems} onOpenMushaf={openMushaf} onOpenVerse={openVerse} />
        ) : null}
        {activeTab === 'notes' ? (
          <NoteListCard items={noteItems} onEditNote={editNote} onOpenMushaf={openMushaf} onOpenVerse={openVerse} />
        ) : null}
        {activeTab === 'khatma' ? (
          <KhatmaSummaryCard
            active={wird !== null}
            dayIndex={wird?.dayIndex}
            durationDays={wird?.durationDays}
            onPress={() => router.push('/khatma' as Href)}
            pagesLoggedToday={wird?.pagesToday}
            todayTarget={wird?.todayTarget}
          />
        ) : null}
      </ScrollView>
      {removed ? (
        <UndoBar
          actionLabel={t('myQuran.undo.action')}
          bottom={bottom + theme.space[2]}
          key={removed.seq}
          message={t('myQuran.undo.removedBookmark', { reference: removed.reference })}
          onAction={undoRemoval}
          onExpire={() => setRemoved(null)}
          testID="my-quran-undo"
        />
      ) : null}
    </SectionScreen>
  );
}
