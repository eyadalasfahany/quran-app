import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import type { BadgeArt, BadgeTier } from '../art/badge-images';

import { BadgeMedal } from './BadgeMedal';

const MEDAL = 36;

/**
 * One other badge of the earned sheet (screens/frames/rewards, BadgeEarnedSheet `.v2-row`): its medal at 36 pt and its
 * title. The row is one label for a screen reader, so every badge in a batch is read once, by its title.
 */
export function EarnedBadgeRow({ art, tier, title, testID }: { art: BadgeArt; tier: BadgeTier; title: string; testID?: string }) {
  const theme = useTheme();

  return (
    <View
      accessible
      accessibilityLabel={title}
      accessibilityRole="text"
      style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3], minHeight: 52, paddingHorizontal: theme.space[4], paddingVertical: theme.space[2] }}
      testID={testID}
    >
      <BadgeMedal art={art} size={MEDAL} state="earned" testID={testID ? `${testID}-medal` : undefined} tier={tier} />
      <UiText style={{ flex: 1, fontSize: 15, lineHeight: 22 }} variant="headline" weight={500}>
        {title}
      </UiText>
    </View>
  );
}
