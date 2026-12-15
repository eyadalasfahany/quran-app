import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/** The name's hero card (frame AsmaaDetail, v2): the brand gradient, the Arabic name in heroInk, the number in heroAccent. */
export function NameHero({ nameAr, position, testID = 'name-hero' }: { nameAr: string; position: number; testID?: string }) {
  const theme = useTheme();
  const { colors } = theme;

  return (
    <View
      style={{
        alignItems: 'center',
        backgroundImage: `linear-gradient(143deg, ${colors.iconTileStart} 0%, ${colors.iconTileEnd} 71%)`,
        borderRadius: theme.radius.hero,
        gap: theme.space[2],
        paddingHorizontal: theme.space[5],
        paddingVertical: theme.space[6],
      }}
      testID={testID}
    >
      <UiText style={{ color: colors.heroAccent }} variant="caption" weight={600}>
        {position}
      </UiText>
      <UiText style={{ color: colors.heroInk, textAlign: 'center' }} variant="displayMd">
        {nameAr}
      </UiText>
    </View>
  );
}
