import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { type TileIcon, UiText, V2IconTile } from '@/shared/ui';
import { HOME_TITLE } from '@/shared/ui/V2SectionHeader';

/** The big title of a Home card (frame «HomeV3», ADR 0153): its icon tile, its name at 26 pt, and an optional action. */
export function HomeCardTitle({ icon, title, action, testID }: { icon: TileIcon; title: string; action?: ReactNode; testID?: string }) {
  const theme = useTheme();

  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }} testID={testID}>
      <V2IconTile icon={icon} />
      <UiText accessibilityRole="header" style={{ flex: 1, ...HOME_TITLE }} variant="displaySm">
        {title}
      </UiText>
      {action}
    </View>
  );
}
