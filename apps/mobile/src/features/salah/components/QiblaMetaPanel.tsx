import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import { formatKilometers } from '../data/distance';
import type { LocationSource } from '../data/location';
import type { CompassAccuracy } from '../hooks/useQiblaHeading';
import { KaabaGlyph } from './KaabaGlyph';

// The frame's own outline icons (screens/, #Qibla), drawn in currentColor.
const ACCURACY_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m16.2 7.8-2.1 6.3-6.3 2.1 2.1-6.3z"/></svg>';
const LOCATION_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';

/**
 * The glass panel under the dial: distance to al-Masjid al-Haram, compass accuracy and
 * the location source (screens/, #Qibla). The screen owns placement; the
 * panel renders only with a known location, so the distance is always a number.
 */
export function QiblaMetaPanel({
  distanceKm,
  accuracy,
  locationSource,
  cityName,
  testID,
}: {
  distanceKm: number;
  accuracy: CompassAccuracy;
  locationSource: LocationSource;
  cityName?: { ar: string; en: string };
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();

  const rowStyle = {
    alignItems: 'center' as const,
    flexDirection: 'row' as const,
    gap: theme.space[3],
    minHeight: 52,
    paddingHorizontal: theme.space[4],
  };
  const dividerStyle = { borderTopColor: theme.colors.playerLine, borderTopWidth: 1 };
  const labelStyle = { color: theme.colors.playerMuted, flex: 1 };
  const valueStyle = { color: theme.colors.playerInk };
  const accuracyText =
    accuracy === 'good'
      ? t('home.salah.qiblaScreen.accuracyGood')
      : accuracy === 'fair'
        ? t('home.salah.qiblaScreen.accuracyFair')
        : accuracy === 'poor'
          ? t('home.salah.qiblaScreen.accuracyPoor')
          : t('home.salah.qiblaScreen.accuracyUnavailable');

  return (
    <View
      style={{
        backgroundColor: theme.colors.playerGlassFill,
        borderColor: theme.colors.playerGlassStroke,
        borderRadius: theme.radius.lg,
        borderWidth: 1,
        // The frame's 0 8px 24px black-at-35% shadow; the glass token is the nearest shadow step.
        boxShadow: theme.shadows.glass,
      }}
      testID={testID}
    >
      <View style={rowStyle}>
        <KaabaGlyph size={theme.size.icon} />
        <UiText style={labelStyle} variant="subhead">
          {t('home.salah.qiblaScreen.distance')}
        </UiText>
        <UiText style={valueStyle} variant="subhead" weight={600}>
          {formatKilometers(distanceKm, locale)} {t('home.salah.qiblaScreen.kmUnit')}
        </UiText>
      </View>

      <View style={[rowStyle, dividerStyle]}>
        <SvgXml color={theme.colors.playerAccent} height={theme.size.iconMd} width={theme.size.iconMd} xml={ACCURACY_ICON} />
        <UiText style={labelStyle} variant="subhead">
          {t('home.salah.qiblaScreen.accuracy')}
        </UiText>
        {/* The label is always set: Android keeps a stale content description when the prop goes back to undefined,
            so TalkBack read «غير متاحة» while the row showed «جيدة». */}
        <UiText
          accessibilityLabel={
            accuracy === 'unavailable' ? t('home.salah.qiblaScreen.accuracyUnavailableA11y') : accuracyText
          }
          style={valueStyle}
          testID="qibla-accuracy-value"
          variant="subhead"
          weight={600}
        >
          {accuracyText}
        </UiText>
      </View>

      <View style={[rowStyle, dividerStyle]}>
        <SvgXml color={theme.colors.playerAccent} height={theme.size.iconMd} width={theme.size.iconMd} xml={LOCATION_ICON} />
        <UiText style={labelStyle} variant="subhead">
          {t('home.salah.qiblaScreen.location')}
        </UiText>
        <UiText style={valueStyle} variant="subhead" weight={600}>
          {locationSource === 'manual' && cityName
            ? cityName[locale]
            : t('home.salah.qiblaScreen.locationAuto')}
        </UiText>
      </View>
    </View>
  );
}
