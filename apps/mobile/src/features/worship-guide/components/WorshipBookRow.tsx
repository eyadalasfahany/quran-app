import { useTranslation } from 'react-i18next';
import { Image, Pressable, View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, spokenComma, UiText, type IconName } from '@/shared/ui';

import type { WorshipBook } from '../data/bookModel';
import { worshipBookTitleKey } from '../data/keys';

const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };

/**
 * One booklet in the guide's «الكتيبات» list (ADR 0158): its cover, title, author, and what kind of booklet it is (the
 * full text, or page pictures). The whole row is one button, read as the title, author and kind. Mirrored chevron.
 */
export function WorshipBookRow({ book, onPress, testID = 'worship-book-row' }: { book: WorshipBook; onPress: () => void; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const title = t(worshipBookTitleKey(book.id));
  const author = t(`worshipGuide.books.authors.${book.author}`);
  const kind = t(book.load === undefined ? 'worshipGuide.books.kindPages' : 'worshipGuide.books.kindText');

  return (
    <Pressable
      accessibilityLabel={[title, author, kind].join(spokenComma(locale))}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        {
          alignItems: 'center',
          flexDirection: 'row',
          gap: theme.space[3],
          minHeight: 56,
          paddingHorizontal: theme.space[4],
          paddingVertical: 14,
        },
        pressed ? { backgroundColor: theme.colors.fillSecondary } : null,
      ]}
      testID={testID}
    >
      <Image
        resizeMode="cover"
        source={book.cover}
        style={{
          borderColor: theme.colors.line,
          borderRadius: 8,
          borderWidth: theme.stroke.hairline,
          height: 79,
          width: 56,
        }}
        testID={`${testID}-cover`}
      />
      <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
        <UiText variant="subhead" weight={500}>
          {title}
        </UiText>
        <UiText tone="muted" variant="caption">
          {author}
        </UiText>
        <UiText tone="goldInk" variant="caption" weight={500}>
          {kind}
        </UiText>
      </View>
      <Icon color={theme.colors.inkMuted} mirrorInRtl name={CHEVRON} size={16} />
    </Pressable>
  );
}
