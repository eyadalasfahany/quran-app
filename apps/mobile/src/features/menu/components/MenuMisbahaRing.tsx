import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { sibhaFilledBeads, sibhaString, SIBHA_BEAD_COUNT } from '@/features/sibha/data/ring-layout';
import { UiText } from '@/shared/ui';

const SIZE = 92;
const CENTER = SIZE / 2;
const BEAD_RADIUS = 2.6;
const RING_RADIUS = CENTER - 8;

/** Beads lit for a count on a string of `beads` (33 by default) whose lap is `round` counts, as on the Misbaha screen. */
export function beadsLit(count: number, beads: number = SIBHA_BEAD_COUNT, round: number = beads): number {
  return sibhaFilledBeads(count, beads, round);
}

/**
 * The Misbaha card's ring (frame MenuV3): 33 beads, lit gold in step with the round's progress, with the count and
 * «من {total}» (only when there is a target) centred over it. Hidden from accessibility; the card's label carries the
 * count.
 */
export function MenuMisbahaRing({ count, target, testID }: { count: number; target: number | null; testID?: string }) {
  const theme = useTheme();
  const locale = useLocale();
  const { t } = useTranslation();
  // The card keeps its 33 beads whatever the target (only the Misbaha screen strings one bead per count); they fill
  // in step with the round.
  const lit = beadsLit(count, SIBHA_BEAD_COUNT, sibhaString(target).round);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: SIZE, width: SIZE }}
      testID={testID}
    >
      <Svg height={SIZE} width={SIZE}>
        {Array.from({ length: SIBHA_BEAD_COUNT }, (_, index) => {
          const angle = -Math.PI / 2 + (2 * Math.PI * index) / SIBHA_BEAD_COUNT;
          return (
            <Circle
              key={index}
              cx={CENTER + RING_RADIUS * Math.cos(angle)}
              cy={CENTER + RING_RADIUS * Math.sin(angle)}
              fill={index < lit ? theme.colors.gold : theme.colors.cardStroke}
              r={BEAD_RADIUS}
            />
          );
        })}
      </Svg>
      <View
        style={{
          alignItems: 'center',
          bottom: 0,
          end: 0,
          justifyContent: 'center',
          position: 'absolute',
          start: 0,
          top: 0,
        }}
      >
        <UiText
          // Frame: a bold 26 UI-font numeral at line-height 1.
          style={{ fontSize: 26, lineHeight: 30 }}
          testID={testID ? `${testID}-count` : undefined}
          variant="body"
          weight={700}
        >
          {formatNumber(count, locale)}
        </UiText>
        {target === null ? null : (
          <UiText style={{ fontSize: 10 }} tone="muted">
            {t('sibha.counter.ofTarget', {
              total: formatNumber(target, locale),
            })}
          </UiText>
        )}
      </View>
    </View>
  );
}
