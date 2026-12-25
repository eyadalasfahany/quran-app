import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Button, type IconName, UiText, V2Card, V2Ring } from '@/shared/ui';

import type { DailyProgressLine } from '../hooks/useDailyProgress';

import { HomeCardTitle } from './HomeCardTitle';
import { DailyProgressEmpty } from './DailyProgressEmpty';
import { DailyProgressRow } from './DailyProgressRow';

const PROGRESS_ICON: IconName = { ios: 'sparkle', android: 'star' };
const RING_SIZE = 72;
const RING_STROKE = 8;

/**
 * Home's «تقدّم اليوم» card (frame «HomeV3», ADR 0116, 0153, ADR 0034 §5): a ring for today's total and a row per goal the
 * user chose, with «تعديل» to open the goals sheet. With nothing chosen it shows the prompt instead. `children` (the
 * «محاسبة اليوم» row) follow the goals; the ring counts the goals alone. An open goal can be marked done by hand
 * (`onMarkGoal`), and «أتممتُ أهداف اليوم كلها» marks every open one (`onMarkAll`).
 */
export function DailyProgressCard({
  percent,
  lines,
  onOpenGoals,
  onMarkGoal,
  onMarkAll,
  children,
  testID = 'home-daily-progress',
}: {
  percent: number;
  lines: readonly DailyProgressLine[];
  onOpenGoals: () => void;
  onMarkGoal?: (key: string) => void;
  onMarkAll?: () => void;
  children?: ReactNode;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;
  const locale = useLocale();
  const hasGoals = lines.length > 0;
  const hasOpenGoal = lines.some((line) => !line.done);

  return (
    <V2Card style={{ gap: theme.space[3], paddingHorizontal: 18, paddingVertical: 16 }} testID={testID}>
      <HomeCardTitle
        action={hasGoals ? (
          <Pressable
            accessibilityLabel={t('home.dailyProgress.edit')}
            accessibilityRole="button"
            onPress={onOpenGoals}
            style={{ alignItems: 'flex-end', justifyContent: 'center', minHeight: theme.size.touchTarget, minWidth: theme.size.touchTarget }}
            testID={`${testID}-edit`}
          >
            <UiText style={{ color: colors.gold }} variant="caption" weight={500}>
              {t('home.dailyProgress.edit')}
            </UiText>
          </Pressable>
        ) : undefined}
        icon={PROGRESS_ICON}
        title={t('home.dailyProgress.title')}
      />
      {hasGoals ? (
        <>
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
            <View style={{ flex: 1, minWidth: 0 }}>
              {lines.map((line) => (
                <DailyProgressRow
                  done={line.done}
                  key={line.key}
                  label={line.label}
                  onPress={onMarkGoal === undefined ? undefined : () => onMarkGoal(line.key)}
                  testID={`${testID}-${line.key}`}
                  value={line.value}
                />
              ))}
              {children}
            </View>
          </View>
          {onMarkAll !== undefined && hasOpenGoal ? (
            <Button
              label={t('home.dailyProgress.markAll')}
              labelTone="ink"
              onPress={onMarkAll}
              stretch
              testID={`${testID}-mark-all`}
              variant="secondary"
            />
          ) : null}
        </>
      ) : (
        <>
          <DailyProgressEmpty onSetGoals={onOpenGoals} testID={`${testID}-empty`} />
          {children}
        </>
      )}
    </V2Card>
  );
}
