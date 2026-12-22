import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import { streakStarXml } from '../art/streak-glyph';
import { useStreaks } from '../state/rewards-store';
import { streakStatus } from '../streak-status';

const GLYPH = 14;
/** The chip's pill is 32 pt tall (screens/, HomeStreakChip); its touch area is 44 pt, reaching 6 pt past it each way. */
const PILL_HEIGHT = 32;
const TOUCH_HEIGHT = 44;

/**
 * The reading streak on Home's «تابع القراءة» card (frame «HomeStreakChip»): a gold pill with a star and the day count, or
 * «ابدأ اليوم» at zero. It opens the rewards screen. Nothing draws until the streaks are read (null), so the card does not
 * jump when they arrive. The touch area is 44 pt, and the pill sits in the card's top row without changing its height.
 */
export function StreakChip() {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const view = useStreaks();
  if (view === null) {
    return null;
  }
  const days = view.reading.current;
  const countText =
    days === 0
      ? t('rewards.streak.start')
      : t('rewards.streak.days', { count: days, formatted: formatNumber(days, locale) });
  const status = streakStatus('reading', view);
  const label = t('rewards.home.chipLabel', { days: countText, status: t(status.key as never) as string });
  const { colors } = theme;

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="link"
      hitSlop={0}
      onPress={() => router.push('/rewards')}
      style={({ pressed }) => [
        {
          alignItems: 'center',
          justifyContent: 'center',
          // The pill's 32 pt stays the layout height; the 44 pt touch area does not push the row.
          marginVertical: -(TOUCH_HEIGHT - PILL_HEIGHT) / 2,
          minHeight: TOUCH_HEIGHT,
          opacity: pressed ? theme.opacity.pressed : 1,
        },
      ]}
      testID="home-streak-chip"
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          alignItems: 'center',
          backgroundColor: colors.chip,
          borderRadius: theme.radius.pill,
          flexDirection: 'row',
          gap: theme.space[1],
          height: PILL_HEIGHT,
          paddingHorizontal: theme.space[3],
        }}
      >
        <SvgXml height={GLYPH} width={GLYPH} xml={streakStarXml(colors.goldBright, colors.surfaceRaised, GLYPH)} />
        <UiText style={{ color: colors.goldInk }} variant="caption" weight={600}>
          {countText}
        </UiText>
      </View>
    </Pressable>
  );
}
