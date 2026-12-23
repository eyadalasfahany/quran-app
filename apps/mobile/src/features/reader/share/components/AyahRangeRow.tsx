import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { useContrastColors, V2Card } from '@/shared/ui';

import { AyahRangeStepper } from './AyahRangeStepper';

// Frame AyahShareImage: the 1 pt divider between the two steppers stands 10 pt clear of the card's top and bottom.
const DIVIDER_MARGIN = 10;

/** Which steps are possible right now, from canStep in ayah-range.ts. */
export type RangeSteps = { startDown: boolean; startUp: boolean; endDown: boolean; endUp: boolean };

/**
 * The start and end ayah of the image, as two steppers side by side in one Redesign v2 card, with a hairline between
 * them (ADR 0120 item 7).
 */
export function AyahRangeRow({
  start,
  end,
  can,
  onStep,
  testID = 'share-range',
}: {
  start: number;
  end: number;
  can: RangeSteps;
  onStep: (which: 'start' | 'end', delta: -1 | 1) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <V2Card style={{ flexDirection: 'row', padding: 0 }} testID={`${testID}-card`}>
      <AyahRangeStepper
        label={t('reader.share.from')}
        name={t('reader.share.fromLabel')}
        onDecrease={can.startDown ? () => onStep('start', -1) : undefined}
        onIncrease={can.startUp ? () => onStep('start', 1) : undefined}
        testID={`${testID}-start`}
        value={start}
      />
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ backgroundColor: colors.cardStroke, marginVertical: DIVIDER_MARGIN, width: theme.stroke.hairline }}
        testID={`${testID}-divider`}
      />
      <AyahRangeStepper
        label={t('reader.share.to')}
        name={t('reader.share.toLabel')}
        onDecrease={can.endDown ? () => onStep('end', -1) : undefined}
        onIncrease={can.endUp ? () => onStep('end', 1) : undefined}
        testID={`${testID}-end`}
        value={end}
      />
    </V2Card>
  );
}
