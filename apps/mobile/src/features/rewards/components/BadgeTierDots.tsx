import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import type { BadgeTier } from '../art/badge-images';

const TIER_LEVEL: Record<BadgeTier, number> = { bronze: 1, silver: 2, gold: 3, platinum: 4 };

/**
 * The four tier dots under an earned badge: the tier's level filled in gold, the rest in the track colour. A badge that is
 * not earned has no dots at all (the frames show none on a locked or a secret badge).
 */
export function BadgeTierDots({ tier, testID }: { tier: BadgeTier; testID?: string }) {
  const { colors } = useTheme();
  const level = TIER_LEVEL[tier];

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ flexDirection: 'row', gap: 3, justifyContent: 'center' }}
      testID={testID}
    >
      {[1, 2, 3, 4].map((index) => (
        <View
          key={index}
          style={{
            backgroundColor: index <= level ? colors.goldBright : colors.cardStroke,
            borderRadius: 3,
            height: 6,
            width: 6,
          }}
          testID={testID ? `${testID}-${index <= level ? 'on' : 'off'}` : undefined}
        />
      ))}
    </View>
  );
}
