import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Rosette, UiText } from '@/shared/ui';

const ORNAMENT = { offset: -40, size: 180 } as const;
const TRACK_HEIGHT = 4;

/**
 * The next-prayer hero (frame «HomeV2» hero palette, ADR 0116): a day or night gradient by the sun's phase, the next
 * prayer's name in heroInk, the place line, and the gold interval progress with the ticking countdown. `children` sit
 * under the progress row (the Home timeline).
 */
export function NextPrayerHero({
  prayerName,
  time,
  city,
  sourceLabel,
  remaining,
  progress,
  night = false,
  children,
  testID = 'salah-hero',
}: {
  /** Localized prayer name («المغرب»). */
  prayerName: string;
  /** Formatted prayer time («٥:٤٧»). */
  time: string;
  /** Manual city name; omitted under automatic location, which knows no city. */
  city?: string;
  /** «تلقائي» / «يدوي». */
  sourceLabel: string;
  /** «١:٢٣» — what the countdown still has to run. */
  remaining: string;
  /** Fraction of the current prayer interval that has passed, 0–1. */
  progress: number;
  /** The sun's phase: the night gradient from Maghrib until Fajr. */
  night?: boolean;
  children?: ReactNode;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;
  const place = [time, city, sourceLabel].filter(Boolean).join(' · ');
  const fraction = Math.min(1, Math.max(0, progress));
  const track = { borderRadius: theme.radius.progress, height: TRACK_HEIGHT };
  const [top, middle, bottom] = night
    ? [colors.heroNightTop, colors.heroNightMid, colors.heroNightBottom]
    : [colors.heroDayTop, colors.heroDayMid, colors.heroDayBottom];
  const accessibilityLabel = t('common.a11yTriple', {
    label: `${t('salah.next')}: ${prayerName} ${time}`,
    title: t('salah.remaining', { time: remaining }),
    detail: sourceLabel,
  });

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessible
      style={{
        backgroundImage: `linear-gradient(180deg, ${top} 0%, ${middle} 54%, ${bottom} 100%)`,
        borderRadius: theme.radius.hero,
        gap: theme.space[2],
        overflow: 'hidden',
        padding: theme.size.cardPadding,
      }}
      testID={testID}
    >
      <Rosette
        color={colors.heroAccent}
        drawKey="salah-hero"
        size={ORNAMENT.size}
        style={{ end: ORNAMENT.offset, opacity: theme.opacity.ornament, position: 'absolute', top: ORNAMENT.offset }}
        testID={`${testID}-rosette`}
      />
      <UiText style={{ color: colors.heroAccent }} variant="caption" weight={500}>
        {t('salah.next')}
      </UiText>
      <UiText style={{ color: colors.heroInk }} testID={`${testID}-name`} variant="displayLg">
        {prayerName}
      </UiText>
      <UiText style={{ color: colors.heroInk, opacity: 0.7 }} testID={`${testID}-place`} variant="subhead">
        {place}
      </UiText>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3], marginTop: theme.space[3] }}>
        <View style={[track, { flex: 1, flexDirection: 'row', overflow: 'hidden' }]} testID={`${testID}-track`}>
          <View
            style={[track, { backgroundColor: colors.heroInk, bottom: 0, left: 0, opacity: 0.18, position: 'absolute', right: 0, top: 0 }]}
          />
          <View style={[track, { backgroundColor: colors.heroAccent, width: `${fraction * 100}%` }]} testID={`${testID}-progress`} />
        </View>
        <UiText style={{ color: colors.heroInk }} testID={`${testID}-remaining`} variant="caption" weight={600}>
          {t('salah.remaining', { time: remaining })}
        </UiText>
      </View>
      {children}
    </View>
  );
}
