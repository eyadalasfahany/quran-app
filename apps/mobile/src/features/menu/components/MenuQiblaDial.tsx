import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

const SIZE = 92;
const CENTER = SIZE / 2;
const TICKS = Array.from({ length: 12 }, (_, index) => index * 30);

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
            stroke={colors.line}
            strokeWidth={1}
            transform={`rotate(${degrees} ${CENTER} ${CENTER})`}
            x1={CENTER}
            x2={CENTER}
            y1={4}
            y2={degrees % 90 === 0 ? 11 : 9}
          />
        ))}
        {bearing === null ? null : (
          // The needle points up at 0° and turns clockwise with the bearing.
          <G origin={`${CENTER}, ${CENTER}`} rotation={bearing}>
            <Path
              d={`M${CENTER} ${CENTER - 28} L${CENTER + 4} ${CENTER + 2} L${CENTER} ${CENTER + 10} L${CENTER - 4} ${CENTER + 2} Z`}
              fill={colors.gold}
            />
          </G>
        )}
        <Circle cx={CENTER} cy={CENTER} fill={colors.gold} r={3} />
      </Svg>
      <UiText style={{ left: 0, position: 'absolute', textAlign: 'center', top: 13, width: SIZE }} tone="muted" variant="caption">
        {t('home.salah.qiblaScreen.cardinalNorth')}
      </UiText>
    </View>
  );
}
