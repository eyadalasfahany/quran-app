import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';
import { V2Card } from '@/shared/ui/V2Card';
import { V2PillButton } from '@/shared/ui/V2PillButton';
import { V2Ring } from '@/shared/ui/V2Ring';

import { MAX_LEVEL } from '../data/level';
import { useKnowledgeLevel } from '../data/hooks/useKnowledgeLevel';
import { useQuizTotals } from '../data/hooks/useQuizTotals';

import { MedalCounts } from './MedalCounts';

/** The level names, by level minus one (literal keys, so the copy check sees each one). */
const LEVEL_NAME_KEYS = [
  'quiz.level.names.1',
  'quiz.level.names.2',
  'quiz.level.names.3',
  'quiz.level.names.4',
  'quiz.level.names.5',
  'quiz.level.names.6',
  'quiz.level.names.7',
  'quiz.level.names.8',
  'quiz.level.names.9',
  'quiz.level.names.10',
] as const;

/**
 * The knowledge level (docs/plans/quiz.md §3.2): a ring with the level's number, its name, what is needed next (or that
 * every level is reached), and the four medal counts. On the quiz home it is the gold card; on «لوحتي» a plain card with the
 * best result and the «اختبر نفسك» button.
 */
export function KnowledgeLevelCard({
  variant,
  onStart,
  testID,
}: {
  variant: 'quiz' | 'dashboard';
  /** The dashboard's button. The quiz home has none. */
  onStart?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const { colors } = theme;
  const level = useKnowledgeLevel();
  const totals = useQuizTotals();
  const top = level.level >= MAX_LEVEL;
  const next = top ? t('quiz.level.max') : t('quiz.level.toward', { level: t(LEVEL_NAME_KEYS[level.level] ?? LEVEL_NAME_KEYS[0]) });
  const dashboard = variant === 'dashboard';

  return (
    <V2Card style={{ gap: 12 }} testID={testID} variant={dashboard ? 'plain' : 'gold'}>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 14 }}>
        <V2Ring fill={colors.gold} progress={level.fraction} size={76} stroke={7} testID={testID ? `${testID}-ring` : undefined}>
          <UiText variant="displaySm">{formatNumber(level.level, locale)}</UiText>
        </V2Ring>
        <View style={{ flex: 1, gap: 2 }}>
          <UiText tone="goldInk" variant="label" weight={500}>
            {t('quiz.level.label')}
          </UiText>
          <UiText variant="displaySm">
            {t(LEVEL_NAME_KEYS[level.level - 1] ?? LEVEL_NAME_KEYS[0])}
          </UiText>
          {dashboard ? (
            <UiText tone="muted" variant="caption">
              {t('quiz.run.best')} {formatNumber(totals.bestRun, locale)}
            </UiText>
          ) : (
            <UiText tone="muted" variant="caption">
              {next}
            </UiText>
          )}
        </View>
        {dashboard && onStart !== undefined ? (
          <V2PillButton chevron={false} label={t('quiz.level.test')} onPress={onStart} testID={testID ? `${testID}-start` : undefined} tone="brand" />
        ) : null}
      </View>
      <View style={{ borderTopColor: colors.line, borderTopWidth: theme.stroke.hairline, paddingTop: 12 }}>
        <MedalCounts counts={level.counts} testID={testID ? `${testID}-medals` : undefined} />
      </View>
    </V2Card>
  );
}
