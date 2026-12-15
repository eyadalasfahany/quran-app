import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/core/theme';
import { Icon, UiText, useContrastColors, v2ToneColors } from '@/shared/ui';

const BULB = { ios: 'lightbulb', android: 'lightbulb' } as const;
const CHEVRON = { ios: 'chevron.right', android: 'chevron_right' } as const;

// The Settings row's tone square is the neutral v2 tile, 40 pt with radius 12, as the v2 list rows draw it (ADR 0116).
const TILE_SIZE = 40;
const TILE_RADIUS = 12;
const ROW_MIN_HEIGHT = 64;

/**
 * The Settings row that opens «اقترح فكرة» (`/settings/suggest`). It is its own group, between the reminders and the about
 * section. A bold title over a muted subtitle, with a neutral tone square and a chevron.
 */
export function SuggestEntryRow({ testID = 'suggest-entry' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const tone = v2ToneColors(theme.colors, 'neutral');
  const title = t('suggest.entryTitle');
  const subtitle = t('suggest.entryHint');

  return (
    <Pressable
      accessibilityLabel={`${title}, ${subtitle}`}
      accessibilityRole="button"
      onPress={() => router.push('/settings/suggest' as Href)}
      style={({ pressed }) => ({
        alignItems: 'center',
        flexDirection: 'row',
        gap: theme.space[3],
        minHeight: ROW_MIN_HEIGHT,
        paddingHorizontal: theme.space[4] - 2,
        paddingVertical: theme.space[3],
        backgroundColor: pressed ? theme.colors.fillSecondary : 'transparent',
      })}
      testID={testID}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          alignItems: 'center',
          backgroundColor: tone.tile,
          borderRadius: TILE_RADIUS,
          flexShrink: 0,
          height: TILE_SIZE,
          justifyContent: 'center',
          width: TILE_SIZE,
        }}
      >
        <Icon color={tone.ink} name={BULB} size={theme.size.iconMd} testID={`${testID}-icon`} />
      </View>
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
        <UiText variant="headline">{title}</UiText>
        <UiText tone="muted" variant="caption">
          {subtitle}
        </UiText>
      </View>
      <Icon color={colors.inkMuted} mirrorInRtl name={CHEVRON} size={16} testID={`${testID}-chevron`} />
    </Pressable>
  );
}
