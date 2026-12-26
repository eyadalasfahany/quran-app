import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { useTheme } from '@/core/theme';
import { UiText, V2ListGroup } from '@/shared/ui';

import { WorshipBookRow } from '../components/WorshipBookRow';
import { booksOf } from '../data/bookLookup';
import { worshipBookRoute } from '../data/navigation';
import type { GuideTab } from '../data/steps';

/**
 * The «الكتيبات» part of a guide (ADR 0158): one line of intro, then the guide's booklets in one list. A row opens the
 * booklet's screen. Composition only.
 */
export function WorshipBooksPanel({ tab }: { tab: GuideTab }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useScreenInsets();

  return (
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
      testID="worship-books-scroll"
    >
      <View style={{ paddingHorizontal: theme.space[1] }}>
        <UiText style={{ lineHeight: 20 }} tone="muted" variant="caption">
          {t('worshipGuide.books.intro')}
        </UiText>
      </View>
      <V2ListGroup dividers="full" testID="worship-books-list">
        {booksOf(tab).map((book) => (
          <WorshipBookRow
            book={book}
            key={book.id}
            onPress={() => router.push(worshipBookRoute(book.id) as Href)}
            testID={`worship-book-row-${book.id}`}
          />
        ))}
      </V2ListGroup>
    </ScrollView>
  );
}
