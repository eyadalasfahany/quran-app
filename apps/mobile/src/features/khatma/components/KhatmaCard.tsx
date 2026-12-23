import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, formatPercent, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, spokenComma, UiText, V2Card, V2ProgressBar, V2Ring } from '@/shared/ui';

import type { KhatmaType } from '../data/model';
import { KhatmaTypeChip } from './KhatmaTypeChip';

const BELL_ICON = { ios: 'bell', android: 'notifications' } as const;
const CHECK_ICON = { ios: 'checkmark', android: 'check' } as const;
// Forward-in-reading-direction, mirrored to the left in Arabic.
const CHEVRON_ICON = { ios: 'chevron.right', android: 'chevron_right' } as const;
const RING_SIZE = 60;
const RING_STROKE = 5;

/** One khatma on the list (ADR 0130): its ring, today's portion and, when set, its reminder. */
export function KhatmaCard({
  name,
  type,
  dayIndex,
  durationDays,
  progress,
  pagesToday,
  todayTarget,
  doneToday,
  reminderLabel = null,
  onPress,
  testID = 'khatma-card',
}: {
  name: string;
  type: KhatmaType;
  dayIndex: number;
  durationDays: number;
  /** 0 to 1: the share of the whole khatma read so far. */
  progress: number;
  pagesToday: number;
  todayTarget: number;
  doneToday: boolean;
  reminderLabel?: string | null;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();

  const percent = formatPercent(Math.round(progress * 100), locale);
  const dayText = t('khatma.summary.dayProgress', {
    day: formatNumber(dayIndex, locale),
    total: formatNumber(durationDays, locale),
  });
  const todayFraction = doneToday ? 1 : todayTarget > 0 ? pagesToday / todayTarget : 0;
  const pagesText = t('khatma.list.pagesOf', {
    count: todayTarget,
    read: formatNumber(pagesToday, locale),
    total: formatNumber(todayTarget, locale),
  });
  const todayText = doneToday ? t('khatma.list.doneToday') : pagesText;
  const label = [name, t(`khatma.type.${type}`), dayText, percent, todayText, reminderLabel]
    .filter((part): part is string => part !== null && part !== '')
    .join(spokenComma(locale));

  return (
    <V2Card accessibilityLabel={label} onPress={onPress} testID={testID}>
      <View style={{ gap: theme.space[3] }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }}>
          <V2Ring progress={progress} size={RING_SIZE} stroke={RING_STROKE} testID={`${testID}-ring`}>
            <UiText variant="subhead" weight={600}>
              {percent}
            </UiText>
          </V2Ring>
          <View style={{ flex: 1, gap: theme.space[1], minWidth: 0 }}>
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2] }}>
              <UiText style={{ flexShrink: 1 }} variant="headline">
                {name}
              </UiText>
              <KhatmaTypeChip type={type} />
            </View>
            <UiText tone="muted" variant="caption">
              {dayText}
            </UiText>
          </View>
          <Icon color={theme.colors.inkMuted} mirrorInRtl name={CHEVRON_ICON} size={theme.size.iconSm} />
        </View>
        <V2ProgressBar progress={todayFraction} testID={`${testID}-today`} />
        <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', gap: theme.space[2] }}>
          {doneToday ? (
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[1] }}>
              <Icon color={theme.colors.brand} name={CHECK_ICON} size={theme.size.iconSm} />
              <UiText style={{ color: theme.colors.brand }} variant="label" weight={600}>
                {todayText}
              </UiText>
            </View>
          ) : (
            <UiText variant="label" weight={600}>
              {todayText}
            </UiText>
          )}
          {reminderLabel ? (
            <View style={{ alignItems: 'center', flexDirection: 'row', flexShrink: 1, gap: theme.space[1] }}>
              <Icon color={theme.colors.inkMuted} name={BELL_ICON} size={theme.size.iconSm} />
              <UiText numberOfLines={1} tone="muted" variant="caption">
                {reminderLabel}
              </UiText>
            </View>
          ) : null}
        </View>
      </View>
    </V2Card>
  );
}
