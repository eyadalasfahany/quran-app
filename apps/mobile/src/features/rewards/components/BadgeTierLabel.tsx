import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import type { BadgeTier } from '../art/badge-images';
import { badgeTierColor } from '../art/tier-colors';

// The small tier pill of the frames: its text takes the tier's ink on the card surface.
export function BadgeTierLabel({ tier, label }: { tier: BadgeTier; label: string }) {
  const theme = useTheme();
  const { ink, rim } = badgeTierColor(theme.name, tier);

  return (
    <View
      style={{
        alignSelf: 'flex-start',
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: rim,
        borderRadius: theme.radius.pill,
        borderWidth: theme.stroke.hairline,
        paddingHorizontal: 8,
        paddingVertical: 1,
      }}
    >
      <UiText style={{ color: ink }} variant="label" weight={500}>
        {label}
      </UiText>
    </View>
  );
}
