import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { usePrayerLocation } from '@/features/salah/hooks';
import { UiText } from '@/shared/ui';
import { spokenComma } from '@/shared/ui/v2-tone';

import { MosquesMapCanvas } from './MosquesMapCanvas';

/** A phone card is 350pt wide (390pt window, 20pt gutter each side) and the strip is 176pt tall. */
export const MENU_MAP_PHONE_WIDTH = 350;
export const MENU_MAP_PHONE_HEIGHT = 176;

/** Wider cards, including the iPad content column, keep the phone strip's height-to-width ratio. */
export function menuMapHeight(cardWidth: number): number {
  if (cardWidth <= 0) {
    return MENU_MAP_PHONE_HEIGHT;
  }
  return Math.round((cardWidth * MENU_MAP_PHONE_HEIGHT) / MENU_MAP_PHONE_WIDTH);
}

/**
 * The worship card (frame MenuMosques): a map strip, then the title. It sits above the worship list, not inside it.
 * The nearest mosque's name and count replace the title once the list exists.
 */
export function MosquesMenuCard({
  onPress,
  testID = 'menu-card-mosques',
}: {
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const title = t('menu.mosques.title');
  const subtitle = t('menu.mosques.subtitle');
  // The place the prayer times already use. The card never asks the phone for its position or for permission: the menu
  // stays mounted behind the other tabs, so a live dot here would run the location all the time.
  const { coords: origin } = usePrayerLocation();
  const [cardWidth, setCardWidth] = useState(0);
  const mapHeight = menuMapHeight(cardWidth);

  return (
    <Pressable
      accessibilityLabel={`${title}${spokenComma(locale)}${subtitle}`}
      accessibilityRole="button"
      onLayout={(event) => setCardWidth(event.nativeEvent.layout.width)}
      onPress={onPress}
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: theme.colors.line,
        borderRadius: theme.radius.hero,
        borderWidth: theme.stroke.hairline,
        marginBottom: theme.space[3],
        overflow: 'hidden',
      }}
      testID={testID}
    >
      {/* A picture inside a button: without this the map takes the tap and the scroll. */}
      <View pointerEvents="none" style={{ backgroundColor: theme.colors.brandSurface, height: mapHeight }} testID={`${testID}-map`}>
        {origin ? <MosquesMapCanvas origin={origin} style={{ height: mapHeight }} /> : null}
      </View>
      <View style={{ gap: theme.space[1], paddingHorizontal: theme.space[4], paddingVertical: theme.space[4] }}>
        <UiText variant="title">{title}</UiText>
        <UiText tone="muted" variant="caption">
          {subtitle}
        </UiText>
      </View>
    </Pressable>
  );
}
