import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { formatNumber, useLocale, type Locale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, UiText, type IconName } from '@/shared/ui';
import { PRAYER_TIMELINE_ICONS } from '@/shared/ui/PrayerTimelineChip';
import { useNow, useNextPrayer, usePrayerLocation, useTodayTimes } from '@/features/salah/hooks';

import { isTime, useNextPrayerCard } from '../data/next-prayer';

import { HomeGlass } from './HomeGlass';

const NO_LOCATION_ICON: IconName = { ios: 'moon.stars', android: 'mosque' };
const ONE_SECOND_MS = 1000;
const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_MINUTE = 60;

// Two digits in the locale's numerals («٠٧»), so the countdown keeps its width.
function twoDigits(value: number, locale: Locale): string {
  return `${formatNumber(Math.floor(value / 10), locale)}${formatNumber(value % 10, locale)}`;
}

/**
 * The hero's next-prayer row (frame «HomeV2»): a glass square with the prayer's icon, the caption and time, the prayer's
 * name, and the countdown `hh:mm:ss` at the end. It ticks once a second on its own clock, so only this row re-renders.
 * Without a location it asks for one. Pressing it opens Salah, as the card did.
 */
export function HomeHeroNextPrayer({ onPress, testID = 'home-hero-next-prayer' }: { onPress: () => void; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;
  const locale = useLocale();
  const now = useNow(ONE_SECOND_MS);
  const card = useNextPrayerCard(now);
  const { coords } = usePrayerLocation();
  const times = useTodayTimes(coords, now);
  const next = useNextPrayer(times, coords, now);
  const caption = t('home.nextPrayer.caption');
  const label =
    card.kind === 'prayer'
      ? [caption, card.name, card.time, card.remaining].join(', ')
      : [caption, t('home.nextPrayer.noLocation')].join(', ');

  // A missing time (polar latitude) reads as no prayer, as in the card.
  const seconds = next && isTime(next.time) ? Math.max(0, Math.floor((next.time.getTime() - now.getTime()) / ONE_SECOND_MS)) : 0;
  const countdown = [
    twoDigits(Math.floor(seconds / SECONDS_PER_HOUR), locale),
    twoDigits(Math.floor((seconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE), locale),
    twoDigits(seconds % SECONDS_PER_MINUTE, locale),
  ].join(':');

  return (
    <Pressable
      accessibilityHint={t('home.nextPrayer.a11yHint')}
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        { alignItems: 'center', flexDirection: 'row', gap: theme.space[3], justifyContent: 'space-between' },
        pressed ? { opacity: theme.opacity.pressed } : null,
      ]}
      testID={testID}
    >
      <View style={{ alignItems: 'center', flex: 1, flexDirection: 'row', gap: theme.space[3], minWidth: 0 }}>
        <HomeGlass borderOpacity={0.65} radius={14} size={theme.size.touchTarget}>
          <Icon
            color={colors.heroAccent}
            name={next && isTime(next.time) ? PRAYER_TIMELINE_ICONS[next.name] : NO_LOCATION_ICON}
            size={24}
          />
        </HomeGlass>
        <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: 6 }}>
            <UiText style={{ color: colors.heroAccent }} testID={`${testID}-caption`} variant="caption" weight={500}>
              {caption}
            </UiText>
            {card.kind === 'prayer' ? (
              <>
                <View style={{ backgroundColor: colors.heroInk, borderRadius: 2, height: 3, opacity: 0.5, width: 3 }} />
                <UiText style={{ color: colors.heroInk, opacity: 0.65 }} variant="caption">
                  {card.time}
                </UiText>
              </>
            ) : null}
          </View>
          {card.kind === 'prayer' ? (
            <UiText style={{ color: colors.heroInk, fontSize: 26, lineHeight: 34 }} testID={`${testID}-name`} variant="displaySm">
              {card.name}
            </UiText>
          ) : (
            <UiText style={{ color: colors.heroInk }} testID={`${testID}-prompt`} variant="subhead">
              {t('home.nextPrayer.noLocation')}
            </UiText>
          )}
        </View>
      </View>
      {card.kind === 'prayer' ? (
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <UiText style={{ color: colors.heroInk, opacity: 0.6 }} variant="caption">
            {t('home.hero.remaining')}
          </UiText>
          <UiText
            style={{ color: colors.heroAccent, fontSize: 20, fontVariant: ['tabular-nums'], letterSpacing: 0.4, lineHeight: 26 }}
            testID={`${testID}-countdown`}
            variant="headline"
            weight={600}
          >
            {countdown}
          </UiText>
        </View>
      ) : null}
    </Pressable>
  );
}
