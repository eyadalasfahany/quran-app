import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useTheme } from '@/core/theme';
import { PLAYER_PATTERN_SVG } from '@/features/audio/art/player-v2-art';
import { UiText } from '@/shared/ui';
import { GradientFill } from '@/shared/ui/GradientFill';

import { MENU_ART } from '../menu-art';

// The frame draws the player's pattern 300 wide (its own ratio), offset past the card's corner and clipped.
const PATTERN_WIDTH = 300;
const PATTERN_HEIGHT = 250;
const CARD_HEIGHT = 146;

/**
 * The «تابع القراءة» card (frame MenuV3): a brand-green gradient card with the pattern behind it, the book tile at the top
 * and the surah in Amiri over the saved ayah and page at the bottom. The caption is spoken only (the frame shows none).
 * The whole card is one button.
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
        justifyContent: 'space-between',
        minHeight: CARD_HEIGHT,
        opacity: pressed ? theme.opacity.pressed : 1,
        overflow: 'hidden',
        padding: theme.space[4],
      })}
      testID={testID}
    >
      {/* Frame: linear-gradient(139deg, start 0%, end 71%). */}
      <GradientFill colors={[theme.colors.iconTileStart, theme.colors.iconTileEnd]} direction="diagonal" offsets={[0, 0.71]} />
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
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.onBrandSurface, borderRadius: theme.radius.md, opacity: 0.12 }]}
        />
        <SvgXml color={theme.colors.goldInk} height={20} width={20} xml={MENU_ART.continueReading.xml} />
      </View>
      <View>
        {/* Frame: Amiri 22 over an 11 pt line. */}
        <UiText style={{ fontSize: 22, lineHeight: 30 }} tone="onBrandSurface" testID={`${testID}-title`} variant="displaySm">
          {title}
        </UiText>
        <UiText style={{ fontSize: 11 }} testID={`${testID}-preview`} tone="onBrandMuted" variant="caption">
          {preview}
        </UiText>
      </View>
    </Pressable>
  );
}
