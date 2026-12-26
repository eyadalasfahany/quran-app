import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { ContentColumn } from '@/core/layout';
import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { goBackOr } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { PrayerGuideTopBar } from '@/features/prayer-guide/components/PrayerGuideTopBar';
import { Screen } from '@/shared/ui';

import { WorshipBookCard } from '../components/WorshipBookCard';
import { WorshipBookContents } from '../components/WorshipBookContents';
import { bookChapters } from '../data/bookLookup';
import type { WorshipBook } from '../data/bookModel';
import { worshipBookTitleKey } from '../data/keys';
import { worshipBookRoute } from '../data/navigation';

import { WorshipBookPagesScreen } from './WorshipBookPagesScreen';

/**
 * A booklet (ADR 0158): a booklet of pictures goes to its pages; a text booklet shows its top bar, its card, and its
 * contents (or one «اقرأ الكتاب» row). Back goes to the guide the booklet belongs to when nothing is under it. Composition only.
 */
export function WorshipBookScreen({ book }: { book: WorshipBook }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useScreenInsets();

  if (book.load === undefined) {
    return <WorshipBookPagesScreen book={book} />;
  }

  const back = () => goBackOr(`/worship-guide/${book.guides[0] ?? 'hajj'}` as Href);
  const open = (index: number) => router.push(worshipBookRoute(book.id, index) as Href);

  return (
    <Screen testID={`screen-worship-book-${book.id}`}>
      <ContentColumn gutter={0}>
        <View style={{ flex: 1, paddingTop: theme.space[2] }}>
          <PrayerGuideTopBar
            leading="back"
            onClose={back}
            showProgress={false}
            testID="worship-book-top-bar"
            title={t(worshipBookTitleKey(book.id))}
          />
          <ScrollView
            contentContainerStyle={{
              gap: theme.space[4],
              paddingBottom: Math.max(theme.space[8], insets.bottom),
              paddingHorizontal: theme.space[4],
              paddingTop: theme.space[4],
            }}
            scrollsToTop={false}
            showsVerticalScrollIndicator={false}
            style={{ flex: 1 }}
            testID="worship-book-scroll"
          >
            <WorshipBookCard book={book} />
            <WorshipBookContents chapters={bookChapters(book)} onOpen={open} />
          </ScrollView>
        </View>
      </ContentColumn>
    </Screen>
  );
}
