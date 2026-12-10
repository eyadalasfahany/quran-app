import { useTranslation } from 'react-i18next';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Polygon } from 'react-native-svg';

import { uiFontFamilies, useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import type { RubEndKind } from '../data/page-place';

const STAR_POINTS = '50,4 63,37 96,50 63,63 50,96 37,63 4,50 37,37';
const STAR_SIZE = 22;
const STAR_SIZE_COMPACT = 18;
const MARK_WIDTH = 36;

function RubEndStar({ color, size, testID }: { color: string; size: number; testID?: string }) {
  return (
    <Svg
      accessibilityElementsHidden
      height={size}
      importantForAccessibility="no-hide-descendants"
      testID={testID}
      viewBox="0 0 100 100"
      width={size}
    >
      <Polygon
        fill="none"
        points={STAR_POINTS}
        stroke={color}
        strokeWidth={1.2}
        testID={testID ? `${testID}-polygon` : undefined}
      />
      <Circle cx={50} cy={50} fill="none" r={12} stroke={color} strokeWidth={1.2} />
    </Svg>
  );
}

export function RubEndMark({
  kind,
  variant = 'block',
  compact = false,
  style,
  testID,
}: {
  kind: RubEndKind;
  variant?: 'block' | 'inline';
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const label = t(`reader.rubEnd.${kind}`);
  const starSize = compact ? STAR_SIZE_COMPACT : STAR_SIZE;

  if (variant === 'inline') {
    return (
      <Text accessibilityLabel={label} accessibilityRole="text" testID={testID}>
        {'\u2009'}
        <Text style={{ color: theme.colors.gold }}>{'\u2605'}</Text>
        {'\u2009'}
        <Text style={{ color: theme.colors.inkMuted, fontFamily: uiFontFamilies[400], fontSize: 12 }}>
          {label}
        </Text>
      </Text>
    );
  }

  return (
    <View
      accessibilityLabel={label}
      accessibilityRole="text"
      style={[
        {
          alignItems: 'center',
          flexShrink: 0,
          gap: 2,
          width: MARK_WIDTH,
        },
        style,
      ]}
      testID={testID}
    >
      <RubEndStar color={theme.colors.gold} size={starSize} testID={testID ? `${testID}-star` : undefined} />
      <UiText
        align="center"
        style={{ fontSize: 10, lineHeight: 12 }}
        tone="muted"
        variant="label"
        weight={400}
      >
        {label}
      </UiText>
    </View>
  );
}