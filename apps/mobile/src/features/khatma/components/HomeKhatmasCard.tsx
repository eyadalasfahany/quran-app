import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { formatNumber, formatPercent, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, spokenComma, UiText, useContrastColors, V2Card, V2Ring, V2SectionHeader } from '@/shared/ui';

import type { HomeWird } from '@/features/home/data/home-wird';

const CHEVRON = { ios: 'chevron.right', android: 'chevron_right' } as const;
// The Home khatma ring (ADR 0116): 60 pt, stroke 5, brand arc on the cardStroke track.
const RING_SIZE = 60;
const RING_STROKE = 5;

/**
 * Home's card for several khatmas (frame «KhatmaHomeCard»): the leading khatma, opened on its own, and the other khatmas
 * of today with «عرض الكل» to the list. Both rows are buttons, so the card is not one button.
 */
export function HomeKhatmasCard({
  wird,
  name,
  onOpen,
  onSeeAll,
  testID = 'home-khatmas-card',
}: {
  wird: HomeWird;
  /** The leading khatma's name (khatmaName). */
  name: string;
  onOpen: () => void;
  onSeeAll: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const locale = useLocale();

  const { dayIndex, durationDays, pagesRead, pagesTotal, pagesToday, todayTarget, startedCount, doneCount } = wird;
  const fraction = pagesTotal > 0 ? Math.min(1, pagesRead / pagesTotal) : 0;
  const percentLabel = formatPercent(Math.round(fraction * 100), locale);
  const doneToday = pagesToday >= todayTarget;

  const dayText = t('khatma.summary.dayProgress', {
    day: formatNumber(dayIndex, locale),
    total: formatNumber(durationDays, locale),
  });
  const pagesText = doneToday
    ? t('khatma.list.doneToday')
    : t('khatma.list.pagesOf', {
        count: todayTarget,
        read: formatNumber(pagesToday, locale),
        total: formatNumber(todayTarget, locale),
      });
  const subtitle = t('khatma.homeMore.subtitle', { day: dayText, pages: pagesText });

  const othersCount = startedCount - 1;
  const othersText = t('khatma.homeMore.others', { count: othersCount, formatted: formatNumber(othersCount, locale) });
  const doneText = t('khatma.homeMore.done', {
    done: formatNumber(doneCount, locale),
    total: formatNumber(startedCount, locale),
  });

  return (
    <View style={{ gap: theme.space[2] }} testID={testID}>
      <V2SectionHeader actionLabel={t('home.selectedAzkar.all')} onAction={onSeeAll} size="lg" testID={`${testID}-header`} title={t('khatma.homeMore.title')} />
      <V2Card style={{ padding: 0 }} testID={`${testID}-card`}>
        <Pressable
          accessibilityLabel={[name, percentLabel, subtitle].join(spokenComma(locale))}
          accessibilityRole="button"
          onPress={onOpen}
          style={({ pressed }) => [
            { alignItems: 'center', flexDirection: 'row', gap: theme.space[4], padding: theme.space[4] },
            pressed ? { opacity: theme.opacity.pressed } : null,
          ]}
          testID={`${testID}-open`}
        >
          <V2Ring fill={theme.colors.brand} progress={fraction} size={RING_SIZE} stroke={RING_STROKE} testID={`${testID}-ring`}>
            <UiText testID={`${testID}-percent`} variant="subhead" weight={700}>
              {percentLabel}
            </UiText>
          </V2Ring>
          <View style={{ flex: 1, gap: theme.space[1] }}>
            <UiText testID={`${testID}-name`} variant="headline">
              {name}
            </UiText>
            <UiText testID={`${testID}-subtitle`} tone="muted" variant="caption">
              {subtitle}
            </UiText>
          </View>
          <Icon color={colors.inkMuted} mirrorInRtl name={CHEVRON} size={theme.size.iconMd} />
        </Pressable>
        <Pressable
          accessibilityLabel={[othersText, doneText].join(spokenComma(locale))}
          accessibilityRole="button"
          onPress={onSeeAll}
          style={({ pressed }) => [
            {
              alignItems: 'center',
              borderColor: colors.cardStroke,
              borderTopWidth: theme.stroke.hairline,
              flexDirection: 'row',
              justifyContent: 'space-between',
              minHeight: 44,
              paddingHorizontal: theme.space[4],
            },
            pressed ? { backgroundColor: theme.colors.fillSecondary } : null,
          ]}
          testID={`${testID}-others`}
        >
          <UiText variant="caption">{othersText}</UiText>
          <UiText tone="muted" variant="caption">
            {doneText}
          </UiText>
        </Pressable>
      </V2Card>
    </View>
  );
}
