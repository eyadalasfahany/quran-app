import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { IconButton } from '@/shared/ui';

const PREVIOUS = { ios: 'chevron.left', android: 'chevron_left' } as const;
const NEXT = { ios: 'chevron.right', android: 'chevron_right' } as const;
/** The gap between the arrows and the ring (frame «AzkarReaderV2»). */
const CONTROLS_GAP = 28;

/**
 * The bottom row (frame «AzkarReaderV2», ADR 0149): the count (or done) control in the middle and the previous and next
 * arrows raised either side of it, 28 pt apart and centred, so they stay near the ring on a wide window. The arrows mirror
 * with the layout direction, so «previous» is on the right in Arabic.
 */
export function AzkarReaderControls({
  canPrevious,
  canNext,
  onPrevious,
  onNext,
  children,
  testID = 'azkar-reader-controls',
}: {
  canPrevious: boolean;
  canNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  children: ReactNode;
  testID?: string;
}) {
  const { t } = useTranslation();
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: CONTROLS_GAP, justifyContent: 'center' }} testID={testID}>
      <IconButton
        disabled={!canPrevious}
        icon={PREVIOUS}
        label={t('azkar.reader.previous')}
        mirrorInRtl
        onPress={onPrevious}
        testID="azkar-reader-previous"
        variant="raised"
      />
      <View style={{ alignItems: 'center' }}>{children}</View>
      <IconButton
        disabled={!canNext}
        icon={NEXT}
        label={t('azkar.reader.next')}
        mirrorInRtl
        onPress={onNext}
        testID="azkar-reader-next"
        variant="raised"
      />
    </View>
  );
}
