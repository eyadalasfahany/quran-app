import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useReducedMotion, useSharedValue, withSpring, type WithSpringConfig } from 'react-native-reanimated';

import { spring } from '@/core/theme/motion';

import type { BeadMaterials } from '../art/bead-materials';
import { SIBHA_RING_SIZE, sibhaStringSpacing } from '../data/ring-layout';
import { SibhaBead, sibhaBeadCentre } from './SibhaBead';
import { SibhaStaticBead, type SibhaBeadState } from './SibhaStaticBead';

// Resolved once on the JS thread; never call `spring()` from Reanimated worklets. Critically damped, so the moving bead
// settles without overshooting onto the next one.
const BEAD_SPRING: WithSpringConfig = { dampingRatio: 1, duration: spring().duration };
// Beads that can be mid-move after a count: the one crossing the gap and the two behind it, which fade to gold. Three,
// so quick taps that start a move before the last one settles still blend.
const MOVING = 3;

/**
 * One lap of the misbaha's string (SibhaV2): `beads` beads, `filled` of them counted. Only the beads a count moves are
 * animated (SibhaBead, driven by this layer's own `progress` on the UI thread); every other bead is a SibhaStaticBead
 * drawn once in its place, so a count costs the same on 100 beads as on 33. A count of one more springs the next bead
 * across the gap; any other change is set at once, and so is every change under Reduce Motion. The layer mounts at
 * `startAt` and springs on to `filled`, which is how a new lap's first bead moves in.
 */
export function SibhaBeadLayer({
  filled,
  beads,
  size,
  materials,
  startAt,
  testID,
}: {
  filled: number;
  beads: number;
  size: number;
  materials: BeadMaterials;
  startAt: number;
  testID: string;
}) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(startAt);
  const previous = useRef(startAt);
  const spacing = useMemo(() => sibhaStringSpacing(beads), [beads]);
  const radius = spacing.radius * (size / SIBHA_RING_SIZE);

  useEffect(() => {
    const before = previous.current;
    previous.current = filled;
    if (filled === before && progress.value === filled) {
      return;
    }
    progress.value = !reduceMotion && filled === before + 1 ? withSpring(filled, BEAD_SPRING) : filled;
  }, [filled, progress, reduceMotion]);

  const firstMoving = Math.max(0, filled - MOVING);
  const beadViews = [];
  for (let index = 0; index < beads; index += 1) {
    const id = `${testID}-bead-${index}`;
    if (index >= firstMoving && index < filled) {
      beadViews.push(
        <SibhaBead
          index={index}
          key={`moving-${index}`}
          materials={materials}
          progress={progress}
          size={size}
          spacing={spacing}
          testID={id}
        />,
      );
      continue;
    }
    const state: SibhaBeadState = index < filled ? 'gold' : 'stone';
    const { x, y } = sibhaBeadCentre(index, index >= filled ? 1 : 0, size, spacing.step, spacing.gap);
    beadViews.push(
      <SibhaStaticBead
        key={`still-${index}`}
        materials={materials}
        radius={radius}
        state={state}
        testID={id}
        x={x}
        y={y}
      />,
    );
  }

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {beadViews}
    </View>
  );
}
