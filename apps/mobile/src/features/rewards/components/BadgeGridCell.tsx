import { Pressable } from 'react-native';

import { UiText } from '@/shared/ui/UiText';

import { BadgeMedal } from './BadgeMedal';
import { BadgeTierDots } from './BadgeTierDots';
import type { BadgeView } from '../state/contract';

/**
 * One badge in the grid (the frame's cell): a 76 pt medal, the title at 12 pt in two lines (ink when earned, muted
 * otherwise), and the tier dots on an earned badge only. A secret badge shows the mark («؟») instead of its title. Each
 * cell is one button with its own label.
 */
export function BadgeGridCell({
  view,
  title,
  tierLabel,
  statusLabel,
  secretLabel,
  hiddenMark,
  comma,
  onPress,
}: {
  view: BadgeView;
  title: string;
  tierLabel: string;
  statusLabel: string;
  secretLabel: string;
  hiddenMark: string;
  /** The spoken separator for the locale. */
  comma: string;
  onPress: (id: string) => void;
}) {
  const { def, state } = view;
  const earned = state === 'earned';
  const secret = state === 'secret';
  const medalState = earned ? 'earned' : secret ? 'hidden' : 'locked';

  return (
    <Pressable
      accessibilityLabel={secret ? secretLabel : `${title}${comma}${tierLabel}${comma}${statusLabel}`}
      accessibilityRole="button"
      onPress={() => onPress(def.id)}
      style={{ alignItems: 'center', flex: 1, gap: 6, minHeight: 44, paddingBottom: 10, paddingHorizontal: 4, paddingTop: 12 }}
      testID={`badge-cell-${def.id}`}
    >
      <BadgeMedal hiddenMark={hiddenMark} size={76} state={medalState} tier={def.tier} art={def.art} />
      <UiText align="center" numberOfLines={2} style={{ minHeight: 32 }} tone={earned ? 'ink' : 'muted'} variant="label" weight={500}>
        {secret ? hiddenMark : title}
      </UiText>
      {earned ? <BadgeTierDots tier={def.tier} testID={`badge-dots-${def.id}`} /> : null}
    </Pressable>
  );
}
