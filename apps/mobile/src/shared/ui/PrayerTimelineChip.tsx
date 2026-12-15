import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/core/theme';

import { Icon, type IconName } from './Icon';
import { UiText } from './UiText';

export type PrayerTimelinePrayer = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export type PrayerTimelineState = 'done' | 'next' | 'later';

export const PRAYER_TIMELINE_ICONS: Record<PrayerTimelinePrayer, IconName> = {
  fajr: { ios: 'sunrise', android: 'wb_twilight' },
  dhuhr: { ios: 'sun.max', android: 'light_mode' },
  asr: { ios: 'sun.min', android: 'wb_sunny' },
  maghrib: { ios: 'sunset', android: 'wb_twilight' },
  isha: { ios: 'moon.stars', android: 'dark_mode' },
};

const CHIP_RADIUS = 12;

/**
 * One prayer on the Redesign v2 hero timeline (ADR 0116). A 36 pt chip with the prayer's icon, its label and time under
 * it. Done is a gold fill, next a white fill with a gold border, later a 10% white fill with a 30% white border.
 * Read as one item: «label time», then the state word.
 */
export function PrayerTimelineChip({
  prayer,
  label,
  time,
  state,
  testID,
}: {
  prayer: PrayerTimelinePrayer;
  label: string;
  time: string;
  state: PrayerTimelineState;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;
  const suffix = state === 'next' ? t('ui.prayerTimeline.next') : state === 'done' ? t('ui.prayerTimeline.past') : '';

  // The chip's fill and border. «Later» paints the white 10% fill and 30% border as overlays, so the alpha stays on the layer.
  const chipStyle =
    state === 'done'
      ? { backgroundColor: colors.heroAccent, borderColor: colors.heroAccent, borderWidth: 1 }
      : state === 'next'
        ? { backgroundColor: colors.heroInk, borderColor: colors.heroAccent, borderWidth: 2 }
        : { backgroundColor: undefined, borderColor: undefined, borderWidth: 0 };
  const iconColor = state === 'later' ? colors.heroInk : colors.heroNightTop;
  const labelStyle = { color: state === 'next' ? colors.heroAccent : colors.heroInk, opacity: state === 'done' ? 0.65 : 1 };
  const timeStyle = { color: colors.heroInk, opacity: state === 'done' ? 0.55 : 0.85 };

  return (
    <View
      accessible
      accessibilityLabel={`${label} ${time}${suffix}`}
      // Shares the row: five fixed 70 pt chips overflowed the narrower Salah hero and clipped Isha.
      style={{ alignItems: 'center', flex: 1, maxWidth: 70 }}
      testID={testID}
    >
      <View
        style={[
          {
            alignItems: 'center',
            borderRadius: CHIP_RADIUS,
            height: 36,
            justifyContent: 'center',
            marginBottom: theme.space[2],
            overflow: 'hidden',
            width: 36,
          },
          chipStyle,
        ]}
        testID={testID ? `${testID}-chip` : undefined}
      >
        {state === 'later' ? (
          <>
            <View
              pointerEvents="none"
              style={{
                backgroundColor: colors.heroInk,
                borderRadius: CHIP_RADIUS,
                bottom: 0,
                left: 0,
                opacity: 0.1,
                position: 'absolute',
                right: 0,
                top: 0,
              }}
              testID={testID ? `${testID}-fill` : undefined}
            />
            <View
              pointerEvents="none"
              style={{
                borderColor: colors.heroInk,
                borderRadius: CHIP_RADIUS,
                borderWidth: theme.stroke.hairline,
                bottom: 0,
                left: 0,
                opacity: 0.3,
                position: 'absolute',
                right: 0,
                top: 0,
              }}
              testID={testID ? `${testID}-border` : undefined}
            />
          </>
        ) : null}
        <Icon color={iconColor} name={PRAYER_TIMELINE_ICONS[prayer]} size={20} />
      </View>
      <UiText style={labelStyle} variant="caption" weight={state === 'next' ? 600 : 500}>
        {label}
      </UiText>
      <UiText style={timeStyle} variant="caption" weight={600}>
        {time}
      </UiText>
    </View>
  );
}
