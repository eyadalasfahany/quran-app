import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText, V2Card, V2Ring } from '@/shared/ui';

import type { DailyProgressLine } from '../hooks/useDailyProgress';

import { DailyProgressEmpty } from './DailyProgressEmpty';
import { DailyProgressRow } from './DailyProgressRow';

const RING_SIZE = 72;
const RING_STROKE = 8;

/**
 * Home's «تقدّم اليوم» card (frame «HomeV2», ADR 0116, ADR 0034 §5): a ring for today's total and a row per goal the
 * user chose, with «تعديل» to open the goals sheet. With nothing chosen it shows the prompt instead. `children` (the
 * continue-Azkar row) sit under a hairline, below the rows.
 */
export function DailyProgressCard({
  percent,
  lines,
  onOpenGoals,
  children,
  testID = 'home-daily-progress',
}: {
  percent: number;
  lines: readonly DailyProgressLine[];
  onOpenGoals: () => void;
  children?: ReactNode;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;
  const locale = useLocale();
  const hasGoals = lines.length > 0;

  return (
    <V2Card style={{ gap: theme.space[3], paddingHorizontal: 18, paddingVertical: 16 }} testID={testID}>
      <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
        <UiText accessibilityRole="header" style={{ fontSize: 20, lineHeight: 28 }} variant="displaySm">
          {t('home.dailyProgress.title')}
        </UiText>
        {hasGoals ? (
          <Pressable
            accessibilityLabel={t('home.dailyProgress.edit')}
            accessibilityRole="button"
            onPress={onOpenGoals}
            style={{ justifyContent: 'center', minHeight: theme.size.touchTarget, minWidth: theme.size.touchTarget }}
            testID={`${testID}-edit`}
          >
            <UiText style={{ color: colors.gold }} variant="caption" weight={500}>
              {t('home.dailyProgress.edit')}
            </UiText>
          </Pressable>
        ) : null}
      </View>
      {hasGoals ? (
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[4] }}>
          <V2Ring
            fill={colors.brand}
            progress={percent / 100}
            size={RING_SIZE}
            stroke={RING_STROKE}
            testID={`${testID}-ring`}
            track={colors.highlightGold}
          >
            <UiText variant="subhead" weight={600}>
              {t('home.dailyProgress.percent', { percent: formatNumber(percent, locale) })}
            </UiText>
          </V2Ring>
          <View style={{ flex: 1, gap: 10, minWidth: 0 }}>
            {lines.map((line) => (
              <DailyProgressRow done={line.done} key={line.key} label={line.label} testID={`${testID}-${line.key}`} value={line.value} />
            ))}
          </View>
        </View>
      ) : (
        <DailyProgressEmpty onSetGoals={onOpenGoals} testID={`${testID}-empty`} />
      )}
      {children ? (
        <>
          <View style={{ backgroundColor: colors.cardStroke, height: theme.stroke.hairline }} />
          {children}
        </>
      ) : null}
    </V2Card>
  );
}
