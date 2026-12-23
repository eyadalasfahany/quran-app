import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';
import { spokenComma } from '@/shared/ui/v2-tone';
import { badgeTierColor } from '@/features/rewards/art/tier-colors';
import type { BadgeTier } from '@/features/rewards/data/catalog-types';

const TIERS: readonly BadgeTier[] = ['bronze', 'silver', 'gold', 'platinum'];

/**
 * The four tier counts of the quiz medals, as the frames draw them: a tier dot, the count in Arabic digits and the tier's
 * name. Read aloud as one line per tier («برونزي، ٥»).
 */
export function MedalCounts({ counts, testID }: { counts: Record<BadgeTier, number>; testID?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const comma = spokenComma(locale);

  return (
    <View style={{ flexDirection: 'row' }} testID={testID}>
      {TIERS.map((tier) => {
        const color = badgeTierColor(theme.name, tier);
        const name = t(`quiz.level.tierLabel.${tier}`);
        const count = formatNumber(counts[tier], locale);
        return (
          <View
            accessible
            accessibilityLabel={`${name}${comma}${count}`}
            key={tier}
            style={{ alignItems: 'center', flex: 1, gap: 4 }}
            testID={testID ? `${testID}-${tier}` : undefined}
          >
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: 6 }}>
              <View
                style={{
                  backgroundColor: color.face,
                  borderColor: color.rim,
                  borderRadius: 7,
                  borderWidth: 1.5,
                  height: 14,
                  width: 14,
                }}
              />
              <UiText variant="headline">{count}</UiText>
            </View>
            <UiText tone="muted" variant="label">
              {name}
            </UiText>
          </View>
        );
      })}
    </View>
  );
}
