import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { Icon, UiText, useContrastColors } from '@/shared/ui';

import { countHadith } from '../counts';
import { bookTitle } from '../titles';

import { HadithNumberBadge } from './HadithNumberBadge';

const CHEVRON = { ios: 'chevron.right', android: 'chevron_right' } as const;
const CHEVRON_SIZE = 16;
const PADDING_Y = 10;
const PADDING_X = 16;
const DEFAULT_TITLE = { fontSize: 19, lineHeight: 33 } as const;

/** A book of a collection: a gold circle with the book number, the title, the hadith count and a chevron. */
export function BookRow({
  book,
  selected = false,
  onPress,
  testID = 'book-row',
}: {
  book: { bookNumber: string; titleAr: string | null; titleEn: string | null; hadithCount: number };
  selected?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const colors = useContrastColors();
  const title = bookTitle(book, locale, t);
  const count = countHadith(book.hadithCount, locale, t);

  return (
    <Pressable
      accessibilityLabel={`${title}, ${count}`}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        // The v2 card's shape (radius 24, cardStroke hairline), kept on a Pressable for the selected state.
        backgroundColor: selected ? theme.colors.glassSelected : theme.colors.surfaceRaised,
        borderColor: theme.colors.cardStroke,
        borderRadius: theme.radius.hero,
        borderWidth: theme.stroke.hairline,
        flexDirection: 'row',
        gap: 12,
        opacity: pressed ? theme.opacity.pressed : 1,
        paddingHorizontal: PADDING_X,
        paddingVertical: PADDING_Y,
      })}
      testID={testID}
    >
      <HadithNumberBadge number={book.bookNumber} size="circle" testID={`${testID}-badge`} />
      <UiText style={[{ flex: 1, minWidth: 0 }, DEFAULT_TITLE]} testID={`${testID}-title`} variant="displaySm">
        {title}
      </UiText>
      <View style={{ alignItems: 'center', flexDirection: 'row', flexShrink: 0, gap: theme.space[2] }}>
        <UiText testID={`${testID}-count`} tone="muted" variant="caption">
          {count}
        </UiText>
        <Icon color={colors.inkMuted} mirrorInRtl name={CHEVRON} size={CHEVRON_SIZE} testID={`${testID}-chevron`} />
      </View>
    </Pressable>
  );
}
