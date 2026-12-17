import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

const SIZE = 92;
const CENTER = SIZE / 2;
// Figma: 60 fine ticks, the four cardinal ones longer and brighter.
const TICKS = Array.from({ length: 60 }, (_, index) => index * 6);
// Figma's needle: a gold wedge, wide at the centre knob and pointed at the Kaaba, drawn north and turned to the bearing.
const NEEDLE = `M${CENTER - 4.5} ${CENTER}L${CENTER + 4.5} ${CENTER}L${CENTER} ${CENTER - 31}Z`;
// Figma: a small gold Kaaba (outline with its band) just past the needle's tip, kept upright.
const KAABA_ORBIT = 38;
const KAABA = 12;

/**
 * The decorative qibla dial on the Menu's Qibla card (frame MenuV3): a ring, sixty ticks, the north mark and a needle at
 * the bearing (drawn as Figma: a darker disc, 60 ticks, a gold wedge pointing to the Kaaba and a cream knob). `bearing` is degrees from north; without one the needle is left out. Hidden from accessibility, because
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
        {/* Figma: the dial is a darker disc inside its ring. */}
        <Circle
          cx={CENTER}
          cy={CENTER}
          fill={colors.surfacePage}
          fillOpacity={0.6}
          r={CENTER - 2}
          stroke={colors.cardStroke}
          strokeWidth={1}
        />
        {TICKS.map((degrees) => {
          const cardinal = degrees % 90 === 0;
          return (
            <Line
              key={degrees}
              opacity={cardinal ? 0.75 : 0.4}
              stroke={cardinal ? colors.ink : colors.inkMuted}
              strokeWidth={cardinal ? 1.6 : 0.8}
              transform={`rotate(${degrees} ${CENTER} ${CENTER})`}
              x1={CENTER}
              x2={CENTER}
              y1={6}
              y2={cardinal ? 14 : 9}
            />
          );
        })}
        {bearing === null ? null : (
          <G origin={`${CENTER}, ${CENTER}`} rotation={bearing}>
            <Path d={NEEDLE} fill={colors.goldInk} />
          </G>
        )}
        {bearing === null ? null : (
          <G
            testID={testID ? `${testID}-kaaba` : undefined}
            transform={`translate(${CENTER + KAABA_ORBIT * Math.sin((bearing * Math.PI) / 180) - KAABA / 2} ${
              CENTER - KAABA_ORBIT * Math.cos((bearing * Math.PI) / 180) - KAABA / 2
            })`}
          >
            <Rect fill={colors.surfacePage} height={KAABA} rx={1.5} stroke={colors.gold} strokeWidth={1.2} width={KAABA} />
            <Line stroke={colors.gold} strokeWidth={1.2} x1={0} x2={KAABA} y1={KAABA / 3} y2={KAABA / 3} />
          </G>
        )}
        {/* Figma: a cream knob over the needle's root. */}
        <Circle cx={CENTER} cy={CENTER} fill={colors.ink} r={4} />
      </Svg>
      <UiText style={{ fontSize: 9, left: 0, lineHeight: 12, position: 'absolute', textAlign: 'center', top: 12, width: SIZE }} tone="muted" variant="caption">
        {t('home.salah.qiblaScreen.cardinalNorth')}
      </UiText>
    </View>
  );
}
