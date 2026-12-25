import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';
import { V2Card } from '@/shared/ui/V2Card';
import { V2PillButton } from '@/shared/ui/V2PillButton';

import { QuizCategoryField } from './QuizCategoryField';

const SPARKLE: IconName = { ios: 'sparkles', android: 'auto_awesome' };

/**
 * The climb on the quiz home (frame QuizHome, second card): the category it asks from, the question it stands at, the right answers in a row, the
 * best result, and «ابدأ» when the climb is at question 1 and unanswered, «متابعة» otherwise. The rule is `start`.
 */
export function CurrentRunCard({
  number,
  streak,
  best,
  start,
  onPress,
  category,
  onPickCategory,
  testID,
}: {
  number: number;
  /** Right answers in a row so far. */
  streak: number;
  best: number;
  /** True when the button reads «ابدأ». */
  start: boolean;
  onPress: () => void;
  /** The name of the category the questions come from («كل الأقسام» for all). */
  category: string;
  /** Opens the choice of a category. */
  onPickCategory: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const { colors } = theme;

  return (
    <V2Card style={{ gap: 12 }} testID={testID}>
      <View style={{ alignItems: 'flex-start', flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <UiText tone="goldInk" variant="label" weight={500}>
            {t('quiz.run.current')}
          </UiText>
          <UiText variant="displayMd">
            {t('quiz.run.question', { formatted: formatNumber(number, locale) })}
          </UiText>
          <UiText tone="muted" variant="caption">
            {t('quiz.run.streak', { count: streak, formatted: formatNumber(streak, locale) })}
          </UiText>
        </View>
        <View style={{ alignItems: 'center', gap: 1 }}>
          <Icon color={colors.gold} name={SPARKLE} size={20} />
          <UiText variant="displaySm">{formatNumber(best, locale)}</UiText>
          <UiText tone="muted" variant="label">
            {t('quiz.run.best')}
          </UiText>
        </View>
      </View>
      <QuizCategoryField onPress={onPickCategory} testID={testID ? `${testID}-category` : undefined} value={category} />
      <V2PillButton
        chevron={false}
        fullWidth
        label={start ? t('quiz.run.start') : t('quiz.run.continue')}
        onPress={onPress}
        testID={testID ? `${testID}-action` : undefined}
        tone="brand"
      />
      <UiText tone="muted" variant="caption">
        {t('quiz.run.note')}
      </UiText>
    </V2Card>
  );
}
