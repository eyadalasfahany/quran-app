import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/core/theme';

import { reciterCover } from '../art/home-v2-art';

import { HomeArt } from '@/shared/ui/HomeArt';

/**
 * A reciter's cover (frame «HomeV2», ADR 0116): the gold headphone on the green gradient tile. Home's recent listens
 * and the player's reciters share it. Decorative: the row around it carries the name.
 */
export function ReciterCover({
  size,
  radius,
  style,
  testID,
}: {
  size: number;
  radius: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          backgroundImage: `linear-gradient(143deg, ${theme.colors.iconTileStart} 0%, ${theme.colors.iconTileEnd} 71%)`,
          borderRadius: radius,
          height: size,
          overflow: 'hidden',
          width: size,
        },
        style,
      ]}
      testID={testID}
    >
      <HomeArt height={size} width={size} xml={reciterCover} />
    </View>
  );
}
