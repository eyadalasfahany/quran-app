import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';

import type { BadgeArt, BadgeTier } from '../art/badge-images';

import { BadgeMedal, type BadgeMedalState } from './BadgeMedal';
import { BadgeTierDots } from './BadgeTierDots';

const CHECK: IconName = { ios: 'checkmark', android: 'check' };

/**
 * The top of the badge sheet, as the frame: the medal at 112 pt, the gold group pill, the title (Amiri), the tier dots of an
 * earned badge, the description, and the date earned.
 */
export function BadgeDetailHero({
  art,
  tier,
  medalState,
  hiddenMark,
  groupLine,
  title,
  description,
  earnedLine,
  earned,
  testID,
}: {
  art: BadgeArt;
  tier: BadgeTier;
  medalState: BadgeMedalState;
  hiddenMark: string;
  /** «وسام القرآن · ذهبي» */
  groupLine: string;
  title: string;
  description: string;
  /** «حصلت عليه في ١٨ ديسمبر ٢٠٢٦», or null. */
  earnedLine: string | null;
  earned: boolean;
  testID?: string;
}) {
  const { colors } = useTheme();

  return (
    <View style={{ alignItems: 'center', gap: 8, paddingTop: 4 }} testID={testID}>
      <BadgeMedal art={art} hiddenMark={hiddenMark} size={112} state={medalState} tier={tier} />
      <View style={{ backgroundColor: colors.highlightGold, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1 }}>
        <UiText style={{ fontSize: 11, lineHeight: 16 }} tone="goldInk" variant="label" weight={500}>
          {groupLine}
        </UiText>
      </View>
      <UiText align="center" style={{ fontSize: 26, lineHeight: 34 }} variant="displayMd" weight={700}>
        {title}
      </UiText>
      {earned ? <BadgeTierDots tier={tier} testID="badge-detail-dots" /> : null}
      <UiText align="center" style={{ lineHeight: 24 }} tone="muted" variant="subhead">
        {description}
      </UiText>
      {earnedLine === null ? null : (
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 4 }}>
          <Icon color={colors.brand} name={CHECK} size={14} />
          <UiText tone="brand" variant="caption" weight={600}>
            {earnedLine}
          </UiText>
        </View>
      )}
    </View>
  );
}
