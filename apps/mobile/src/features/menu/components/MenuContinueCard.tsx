import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useTheme } from '@/core/theme';
import { PLAYER_PATTERN_SVG } from '@/features/audio/art/player-v2-art';
import { Icon, UiText } from '@/shared/ui';
import { GradientFill } from '@/shared/ui/GradientFill';

import { MENU_ICON } from '../menu-icons';

// The frame draws the player's pattern 300 wide (its own ratio), offset past the card's corner and clipped.
const PATTERN_WIDTH = 300;
const PATTERN_HEIGHT = 250;
const CARD_HEIGHT = 146;

/**
 * The «تابع القراءة» card (frame MenuV3): a brand-green gradient card with the pattern behind it, the caption, the surah in Amiri and the saved ayah and
 * page. The whole card is one button.
 */
export function MenuContinueCard({
  caption,
  title,
  preview,
  onPress,
  testID,
}: {
  caption: string;
  title: string;
  preview: string;
  onPress: () => void;
  testID: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <Pressable
      accessibilityLabel={t('common.a11yTriple', { label: caption, title, detail: preview })}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: theme.colors.brandSurface,
        borderRadius: theme.radius.hero,
        flex: 1,
        gap: theme.space[2],
        justifyContent: 'space-between',
        minHeight: CARD_HEIGHT,
        opacity: pressed ? theme.opacity.pressed : 1,
        overflow: 'hidden',
        padding: theme.space[4],
      })}
      testID={testID}
    >
      <GradientFill colors={[theme.colors.iconTileStart, theme.colors.iconTileEnd]} />
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { opacity: 0.6 }]}
        testID={`${testID}-pattern`}
      >
        <SvgXml height={PATTERN_HEIGHT} style={{ left: -60, position: 'absolute', top: -40 }} width={PATTERN_WIDTH} xml={PLAYER_PATTERN_SVG} />
      </View>
      <View
        style={{
          alignItems: 'center',
          alignSelf: 'flex-start',
          height: 40,
          justifyContent: 'center',
          width: 40,
        }}
      >
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.onBrand, borderRadius: theme.radius.md, opacity: 0.12 }]}
        />
        <Icon color={theme.colors.onBrand} name={MENU_ICON.mushaf} size={20} />
      </View>
      <UiText tone="onBrandMuted" variant="caption">
        {caption}
      </UiText>
      <UiText tone="onBrandSurface" testID={`${testID}-title`} variant="displaySm">
        {title}
      </UiText>
      <UiText testID={`${testID}-preview`} tone="onBrandMuted" variant="caption">
        {preview}
      </UiText>
    </Pressable>
  );
}
