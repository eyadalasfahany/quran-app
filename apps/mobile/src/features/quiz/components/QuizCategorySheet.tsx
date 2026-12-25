import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { ModalSheet } from '@/features/reader/components/ModalSheet';
import { SheetTitle } from '@/shared/ui/SheetTitle';
import { UiText } from '@/shared/ui/UiText';
import { V2ListGroup } from '@/shared/ui/V2ListGroup';
import { V2ListRow } from '@/shared/ui/V2ListRow';

import type { QuizCategory } from '../data/types';

/**
 * «اختر القسم» (frame QuizCategorySheet, ADR 0155): every category together, or one of them, each with its number of
 * questions. A press chooses and closes.
 */
export function QuizCategorySheet({
  categories,
  selected,
  onSelect,
  onClose,
  visible,
  testID = 'quiz-category-sheet',
}: {
  categories: readonly QuizCategory[];
  /** The chosen slug, or null for every category. */
  selected: string | null;
  onSelect: (slug: string | null) => void;
  onClose: () => void;
  visible: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const title = t('quiz.category.title');
  const questions = (count: number) => t('quiz.count.questions', { count, formatted: formatNumber(count, locale) });
  const all = categories.reduce((sum, category) => sum + category.total, 0);

  return (
    <ModalSheet header={<SheetTitle testID={`${testID}-title`}>{title}</SheetTitle>} initialDetent="full" label={title} onClose={onClose} testID={testID} visible={visible}>
      {(sheet) => {
        const choose = (slug: string | null) => sheet.closeThen(() => onSelect(slug));
        return (
          <View style={{ gap: 14 }}>
            <UiText tone="muted" variant="caption">
              {t('quiz.category.note')}
            </UiText>
            <View accessibilityLabel={title} accessibilityRole="radiogroup" style={{ gap: 14 }}>
              <V2ListGroup>
                <V2ListRow checked={selected === null} onPress={() => choose(null)} subtitle={questions(all)} testID={`${testID}-all`} title={t('quiz.category.all')} />
              </V2ListGroup>
              <V2ListGroup dividers="full">
                {categories.map((category) => (
                  <V2ListRow
                    checked={selected === category.slug}
                    key={category.slug}
                    onPress={() => choose(category.slug)}
                    subtitle={questions(category.total)}
                    testID={`${testID}-${category.slug}`}
                    title={category.name}
                  />
                ))}
              </V2ListGroup>
            </View>
          </View>
        );
      }}
    </ModalSheet>
  );
}
