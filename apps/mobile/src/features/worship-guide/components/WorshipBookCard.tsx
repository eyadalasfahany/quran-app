import { useTranslation } from 'react-i18next';
import { Image, Linking, Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { arabicTextDirection, UiText, V2Card } from '@/shared/ui';

import type { WorshipBook } from '../data/bookModel';

import { WorshipBookPdfButton } from './WorshipBookPdfButton';

/**
 * The source card at the top of a booklet's screen (ADR 0158): the cover, the full title (Arabic, always right to left),
 * the author, what the copy says about itself, the PDF pill, and a link to the book's page on the Presidency's site.
 */
export function WorshipBookCard({ book, testID = 'worship-book-card' }: { book: WorshipBook; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const title = book.title;
  const author = t(`worshipGuide.books.authors.${book.author}`);
  const copied =
    book.load === undefined
      ? t('worshipGuide.books.copiedPages')
      : `${t('worshipGuide.books.copiedText')} ${t('worshipGuide.books.versesNote')}`;
  const openPage = () => {
    Linking.openURL(book.page).catch(() => undefined);
  };

  return (
    <V2Card testID={testID}>
      <View style={{ gap: theme.space[4] }}>
      <View style={{ flexDirection: 'row', gap: theme.space[4] }}>
        <Image
          resizeMode="cover"
          source={book.cover}
          style={{
            borderColor: theme.colors.line,
            borderRadius: 8,
            borderWidth: theme.stroke.hairline,
            height: 124,
            width: 88,
          }}
          testID={`${testID}-cover`}
        />
        <View style={{ flex: 1, gap: theme.space[1], minWidth: 0 }}>
          <UiText style={arabicTextDirection} variant="subhead" weight={600}>
            {title}
          </UiText>
          <UiText tone="muted" variant="caption">
            {author}
          </UiText>
        </View>
      </View>
        <UiText style={{ lineHeight: 20 }} tone="muted" variant="caption">
          {copied}
        </UiText>
        <WorshipBookPdfButton url={book.pdf} />
        <Pressable
          accessibilityRole="link"
          onPress={openPage}
          style={({ pressed }) => [{ alignItems: 'center', alignSelf: 'stretch', justifyContent: 'center', minHeight: 44 }, pressed ? { opacity: theme.opacity.pressed } : null]}
          testID={`${testID}-page`}
        >
          <UiText tone="brand" variant="subhead" weight={500}>
            {t('worshipGuide.books.openPage')}
          </UiText>
        </Pressable>
      </View>
    </V2Card>
  );
}
