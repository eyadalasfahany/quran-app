import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

const SIZE = 92;
const CENTER = SIZE / 2;
const TICKS = Array.from({ length: 12 }, (_, index) => index * 30);
// The frame draws its needle from the centre to (64, 66); it is turned from that bearing to the real one.
const FRAME_NEEDLE_BEARING = (Math.atan2(18, -20) * 180) / Math.PI;

/**
 * The decorative qibla dial on the Menu's Qibla card (frame MenuV3): a ring, twelve ticks, the north mark and a needle at
 * the bearing. `bearing` is degrees from north; without one the needle is left out. Hidden from accessibility, because
 * the card's label carries the bearing.
 */
export function MenuQiblaDial({ bearing, testID }: { bearing: number | null; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: SIZE, width: SIZE }}
      testID={testID}
    >
      <Svg height={SIZE} width={SIZE}>
        <Circle cx={CENTER} cy={CENTER} fill="none" r={CENTER - 2} stroke={colors.cardStroke} strokeWidth={1} />
        {TICKS.map((degrees) => (
          <Line
            key={degrees}
            opacity={0.7}
            stroke={colors.inkMuted}
            strokeWidth={1}
            transform={`rotate(${degrees} ${CENTER} ${CENTER})`}
            x1={CENTER}
            x2={CENTER}
            y1={5}
            y2={degrees % 90 === 0 ? 11 : 9}
          />
        ))}
        {bearing === null ? null : (
          // The frame's needle (a round-capped shaft and its head), turned clockwise to the bearing.
          <G origin={`${CENTER}, ${CENTER}`} rotation={bearing - FRAME_NEEDLE_BEARING}>
            <Path d="M46 46l18 20" stroke={colors.gold} strokeLinecap="round" strokeWidth={3} />
            <Path d="M46 46L60 62l-5 2z" fill={colors.gold} />
          </G>
        )}
        <Circle cx={CENTER} cy={CENTER} fill={colors.gold} r={3.5} />
      </Svg>
      <UiText style={{ fontSize: 9, left: 0, lineHeight: 12, position: 'absolute', textAlign: 'center', top: 5, width: SIZE }} tone="muted" variant="caption">
        {t('home.salah.qiblaScreen.cardinalNorth')}
      </UiText>
    </View>
  );
}
