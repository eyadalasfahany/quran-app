import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';
import { spokenComma } from '@/shared/ui/v2-tone';
import { bandOf, difficultyAt } from '../data/difficulty';

const SEGMENTS = { 1: 10, 2: 15 } as const;

/**
 * The climb's difficulty (docs/plans/quiz.md §3): easy 1–10 and medium 11–25 as segments that fill as the climb goes on,
 * with the next band's start in words. From question 26 there are no segments, only «صعب».
 */
export function QuizDifficultyBar({ number, testID }: { number: number; testID?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const { colors } = theme;
  const comma = spokenComma(locale);
  const difficulty = difficultyAt(number);

  if (difficulty === 3) {
    return (
      <View accessibilityLabel={t('quiz.play.difficulty.hard')} accessible testID={testID}>
        <UiText variant="caption" weight={600}>{t('quiz.play.difficulty.hard')}</UiText>
      </View>
    );
  }

  const band = bandOf(number);
  const total = SEGMENTS[difficulty];
  const filled = number - band.start;
  const label = difficulty === 1 ? t('quiz.play.difficulty.easy') : t('quiz.play.difficulty.medium');
  const note =
    difficulty === 1
      ? t('quiz.play.mediumStart', { formatted: formatNumber(11, locale) })
      : t('quiz.play.hardStart', { formatted: formatNumber(26, locale) });

  return (
    <View
      accessibilityLabel={`${label}${comma}${note}`}
      accessibilityRole="progressbar"
      accessibilityValue={{ max: total, min: 0, now: filled }}
      accessible
      style={{ gap: 6 }}
      testID={testID}
    >
      <View style={{ flexDirection: 'row', gap: 5 }}>
        {Array.from({ length: total }, (_, index) => (
          <View
            key={index}
            style={{
              backgroundColor: index < filled ? colors.goldBright : colors.cardStroke,
              borderRadius: 3,
              flex: 1,
              height: 5,
            }}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <UiText variant="caption" weight={600}>{label}</UiText>
        <UiText tone="muted" variant="caption">
          {note}
        </UiText>
      </View>
    </View>
  );
}
