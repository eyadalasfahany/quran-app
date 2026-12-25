import { I18nManager, View } from 'react-native';

import { useTheme } from '@/core/theme';

/**
 * The Redesign v2 progress bar (ADR 0116): a cardStroke track with a fill that grows from the start edge. The row is
 * laid out with flexDirection row, so React Native puts the fill on the right in Arabic and the left in English.
 * The gold fill is a gradient from goldBright to gold; the brand fill is solid.
 */
export function V2ProgressBar({
  progress,
  tone = 'gold',
  height = 5,
  accessible = false,
  testID = 'v2-progress-bar',
}: {
  /** 0 to 1; values outside the range are clamped. */
  progress: number;
  tone?: 'gold' | 'brand';
  height?: number;
  /** True where the bar stands alone and a screen reader should stop on it; elsewhere the text beside it says it. */
  accessible?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const fraction = Math.min(Math.max(progress, 0), 1);
  const fillStyle =
    tone === 'gold'
      ? // CSS angles do not mirror, so the bright end is put on the start edge by hand.
        { backgroundImage: `linear-gradient(${I18nManager.isRTL ? 270 : 90}deg, ${colors.goldBright}, ${colors.gold})` }
      : { backgroundColor: colors.brand };

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
      accessible={accessible || undefined}
      style={{
        backgroundColor: colors.cardStroke,
        borderRadius: height / 2,
        flexDirection: 'row',
        height,
        overflow: 'hidden',
        width: '100%',
      }}
      testID={testID}
    >
      <View
        style={[{ borderRadius: height / 2, height: '100%', width: `${fraction * 100}%` }, fillStyle]}
        testID={`${testID}-fill`}
      />
    </View>
  );
}
