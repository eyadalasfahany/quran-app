import { memo } from 'react';
import { View } from 'react-native';

import { beadGradient, type BeadMaterials } from '../art/bead-materials';
import { SIBHA_BEAD_RADIUS, SIBHA_CURRENT_BEAD_RADIUS } from '../data/ring-layout';

/** What a bead shows when it is not moving: not counted yet, counted, or the newest counted bead. */
export type SibhaBeadState = 'stone' | 'gold' | 'current';

function SibhaStaticBeadView({
  x,
  y,
  radius,
  state,
  materials,
  testID,
}: {
  /** The bead's centre in the string box. */
  x: number;
  y: number;
  radius: number;
  state: SibhaBeadState;
  materials: BeadMaterials;
  testID?: string;
}) {
  const current = state === 'current';

  return (
    <View
      importantForAccessibility="no"
      pointerEvents="none"
      style={{
        backgroundImage: beadGradient(materials[state]),
        borderRadius: radius,
        boxShadow: current ? `0 0 22px ${materials.glow}` : `0 1px 2px ${materials.shadow}`,
        height: radius * 2,
        left: x - radius,
        position: 'absolute',
        top: y - radius,
        transform: current ? [{ scale: SIBHA_CURRENT_BEAD_RADIUS / SIBHA_BEAD_RADIUS }] : undefined,
        width: radius * 2,
      }}
      testID={testID}
    />
  );
}

/**
 * A bead that is not moving (SibhaV2): drawn once in its place and look, with no animation of its own. Memoised, so a
 * count re-renders only the few beads whose look changes; the moving ones are SibhaBead. Placed from the top-left of the
 * string's LTR box, so RTL never mirrors it.
 */
export const SibhaStaticBead = memo(SibhaStaticBeadView);
