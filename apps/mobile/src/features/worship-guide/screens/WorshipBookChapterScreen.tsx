import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { openContentDb, useContentDb } from '@/core/db/content/open';
import { ContentColumn } from '@/core/layout';
import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { formatNumber, useLocale } from '@/core/i18n';
import { goBackOr } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { PrayerGuideNav } from '@/features/prayer-guide/components/PrayerGuideNav';
import { PrayerGuideTopBar } from '@/features/prayer-guide/components/PrayerGuideTopBar';
import { Screen } from '@/shared/ui';
import type { Href } from 'expo-router';

import { WorshipBookChapterTitle } from '../components/WorshipBookChapterTitle';
import { WorshipBookNotes } from '../components/WorshipBookNotes';
import { WorshipBookText } from '../components/WorshipBookText';
import { bookChapters } from '../data/bookLookup';
import type { WorshipBook } from '../data/bookModel';
import { worshipBookTitleKey } from '../data/keys';
import { resolveBookVerses } from '../data/bookVerses';
import { worshipBookRoute } from '../data/navigation';

/**
 * One chapter of a text booklet (ADR 0158): the top bar with «٢ من ١٧», the chapter's heading, its words, its footnotes,
 * then the previous and next controls. The last chapter's control says «تم» and goes back to the booklet. Moving between
 * chapters changes this screen's state, not the route stack. The quoted verses come from the app's mushaf text, resolved once
 * per booklet when the content database is ready. Composition only.
 */
export function WorshipBookChapterScreen({ book, index }: { book: WorshipBook; index: number }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const insets = useScreenInsets();
  const { ready } = useContentDb();
  const [current, setCurrent] = useState(index);

  const chapters = useMemo(() => bookChapters(book), [book]);
  const text = useMemo(() => (book.load === undefined ? null : book.load()), [book]);
  const verses = useMemo(
    () => (ready && text !== null ? resolveBookVerses(openContentDb().executor, text.chapters.flatMap((item) => item.blocks), text.notes) : new Map<string, string>()),
    [ready, text],
  );

  const chapter = chapters[current];
  if (text === null || chapter === undefined) {
    return null;
  }

  const last = current === chapters.length - 1;
  const [first, end] = chapter.notes;
  const notes = first <= end ? text.notes.slice(first - 1, end) : [];
  const back = () => goBackOr(worshipBookRoute(book.id) as Href);
  const onNext = () => (last ? back() : setCurrent(current + 1));

  return (
    <Screen testID={`screen-worship-book-chapter-${book.id}`}>
      <ContentColumn gutter={0}>
        <View style={{ flex: 1, paddingTop: theme.space[2] }}>
          <PrayerGuideTopBar
            leading="back"
            onClose={back}
            progressLabel={t('worshipGuide.books.position', {
              current: formatNumber(current + 1, locale),
              total: formatNumber(chapters.length, locale),
            })}
            testID="worship-book-chapter-top-bar"
            title={t(worshipBookTitleKey(book.id))}
          />
          <ScrollView
            contentContainerStyle={{
              gap: theme.space[4],
              paddingBottom: theme.space[4],
              paddingHorizontal: theme.space[4],
              paddingTop: theme.space[4],
            }}
            key={current}
            scrollsToTop={false}
            showsVerticalScrollIndicator={false}
            style={{ flex: 1 }}
            testID="worship-book-chapter-scroll"
          >
            <WorshipBookChapterTitle fallback={t('worshipGuide.books.opening')} lines={chapter.title} />
            <WorshipBookText blocks={chapter.blocks} verses={verses} />
            <WorshipBookNotes first={first} notes={notes} verses={verses} />
          </ScrollView>
          <View style={{ paddingBottom: Math.max(theme.space[8], insets.bottom), paddingTop: theme.space[4] }}>
            <PrayerGuideNav
              action={last ? 'finish' : 'next'}
              canPrevious={current > 0}
              nextLabel={last ? undefined : t('worshipGuide.books.nextChapter')}
              onNext={onNext}
              onPrevious={() => setCurrent(current - 1)}
              previousLabel={t('worshipGuide.books.previousChapter')}
            />
          </View>
        </View>
      </ContentColumn>
    </Screen>
  );
}
