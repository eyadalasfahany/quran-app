import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { eightPointStar } from '@/shared/ui/svg-path';
import { UiText } from '@/shared/ui/UiText';

import { badgeLockedColor } from '../art/tier-colors';

const LOCK: IconName = { ios: 'lock.fill', android: 'lock', androidFilled: true };

// The frames' 100 × 100 outline: two equal squares, one turned 45°, dashed. Each square's corner radius is 34√2 so its
// side is 68, as in Rewards.html.
const STAR = eightPointStar(50, 50, 34 * Math.SQRT2);

/**
 * The dashed star of a badge not yet earned. `locked` shows a lock; `hidden` shows the caller's mark (a secret badge's
 * «؟»). Decorative: the medal around it carries the accessibility.
 */
export function BadgeOutline({
  size,
  state,
  hiddenMark,
  testID,
}: {
  size: number;
  state: 'locked' | 'hidden';
  /** The text shown in a hidden badge. Passed in so the copy stays in the locale files. */
  hiddenMark?: string;
  testID?: string;
}) {
  const theme = useTheme();
  const { track, stroke } = badgeLockedColor(theme.name);

  return (
    <View style={{ height: size, width: size }} testID={testID}>
      <Svg height={size} viewBox="0 0 100 100" width={size}>
        {STAR.map((outline, index) => (
          <Path
            d={outline.d}
            fill={track}
            key={index}
            stroke={stroke}
            strokeDasharray={[5, 4]}
            strokeWidth={3}
            testID={testID ? `${testID}-stroke-${index}` : undefined}
          />
        ))}
      </Svg>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.centre]}>
        {state === 'locked' ? (
          <Icon color={theme.colors.inkMuted} name={LOCK} size={size * 0.28} />
        ) : hiddenMark !== undefined ? (
          <UiText style={{ fontSize: size * 0.36 }} tone="muted" variant="title" weight={700}>
            {hiddenMark}
          </UiText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  centre: { alignItems: 'center', justifyContent: 'center' },
});
