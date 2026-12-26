import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText, V2ListGroup, V2ListRow } from '@/shared/ui';
import { PrayerGuideSectionLabel } from '@/features/prayer-guide/components/PrayerGuideSectionLabel';

import type { BookChapter } from '../data/bookModel';

/**
 * A text booklet's contents (ADR 0158): «المحتويات», then each chapter numbered in Arabic digits, titled by the last line
 * of its heading (or «بداية الكتاب» when it has none). A booklet with one chapter shows one «اقرأ الكتاب» row instead.
 */
export function WorshipBookContents({
  chapters,
  onOpen,
  testID = 'worship-book-contents',
}: {
  chapters: readonly BookChapter[];
  onOpen: (index: number) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();

  if (chapters.length === 1) {
    return (
      <V2ListGroup dividers="full" testID={testID}>
        <V2ListRow onPress={() => onOpen(0)} testID={`${testID}-read`} title={t('worshipGuide.books.read')} />
      </V2ListGroup>
    );
  }

  return (
    <View style={{ gap: theme.space[2] }} testID={testID}>
      <PrayerGuideSectionLabel label={t('worshipGuide.books.contents')} testID={`${testID}-label`} />
      <V2ListGroup dividers="full">
        {chapters.map((chapter, index) => (
          <V2ListRow
            key={index}
            leading={
              <UiText tone="muted" variant="subhead" weight={400}>
                {formatNumber(index + 1, locale)}
              </UiText>
            }
            onPress={() => onOpen(index)}
            testID={`${testID}-${index}`}
            title={chapter.title.at(-1) ?? t('worshipGuide.books.opening')}
          />
        ))}
      </V2ListGroup>
    </View>
  );
}
