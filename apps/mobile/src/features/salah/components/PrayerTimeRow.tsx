import { memo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import type { PrayerTimesOutput } from '../data/prayer-times';
import type { SeasonalRowKey } from '../data/seasonal-times';

import { PrayerRowIcon } from './PrayerRowIcon';

/**
 * Times-card row (ADR 0057 redesign): leading prayer glyph, name (+ «قادمة» when active),
 * time, and reminder bell. No sky photos. Past / sunrise use muted ink.
 */
function PrayerTimeRowView({
  prayerKey,
  name,
  subtitle,
  time,
  active = false,
  muted = false,
  past = false,
  bell,
  testID,
}: {
  prayerKey: keyof PrayerTimesOutput | SeasonalRowKey;
  name: string;
  /** A caption under the name, for the seasonal rows (ADR 0144). It wraps; it is never cut short. */
  subtitle?: string;
  /** Formatted time («٥:١٠»). Absent for a row with no clock time (Taraweeh). */
  time?: string;
  /** The prayer the hero counts down to. */
  active?: boolean;
  /** الشروق — marker, not a صلاة. */
  muted?: boolean;
  /** Past today (and not active): muted ink. */
  past?: boolean;
  /** PrayerBell; الشروق passes nothing. */
  bell?: ReactNode;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const inkMuted = muted || past;
  const nameColor = active ? 'brand' : inkMuted ? 'muted' : 'ink';

  return (
    <View
      style={{
        alignItems: 'center',
        backgroundColor: active ? theme.colors.fillSecondary : 'transparent',
        flexDirection: 'row',
        gap: theme.space[3],
        minHeight: 56,
        overflow: 'hidden',
        paddingEnd: theme.space[2],
        paddingStart: theme.space[4],
        paddingVertical: theme.space[2],
      }}
      testID={testID}
    >
      {active ? (
        <View
          style={{ backgroundColor: theme.colors.brand, bottom: 0, position: 'absolute', start: 0, top: 0, width: 3 }}
          testID={testID ? `${testID}-active-bar` : undefined}
        />
      ) : null}
      <PrayerRowIcon
        muted={inkMuted}
        prayerKey={prayerKey}
        testID={testID ? `${testID}-icon` : undefined}
      />
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
        <UiText numberOfLines={1} tone={nameColor} variant="body" weight={active ? 600 : 400}>
          {name}
        </UiText>
        {subtitle ? (
          <UiText testID={testID ? `${testID}-subtitle` : undefined} tone="muted" variant="caption">
            {subtitle}
          </UiText>
        ) : null}
        {active ? (
          <UiText testID={testID ? `${testID}-badge` : undefined} tone="brand" variant="caption" weight={500}>
            {t('salah.upcoming')}
          </UiText>
        ) : null}
      </View>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[1] }}>
        {time ? (
          <UiText tone={nameColor} variant="headline" weight={active ? 700 : 600}>
            {time}
          </UiText>
        ) : null}
        {bell ?? (
          <View
            accessible={false}
            importantForAccessibility="no"
            style={{ height: theme.size.touchTarget, width: theme.size.touchTarget }}
            testID={testID ? `${testID}-bell-slot` : undefined}
          />
        )}
      </View>
    </View>
  );
}

export const PrayerTimeRow = memo(PrayerTimeRowView);
