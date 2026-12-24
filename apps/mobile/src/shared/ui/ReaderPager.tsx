import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/core/theme';

import { IconButton } from './IconButton';
import type { IconName } from './Icon';
import { UiText } from './UiText';
import { V2PillButton } from './V2PillButton';

const PREVIOUS: IconName = { ios: 'chevron.left', android: 'chevron_left' };
const POSITION_MIN_WIDTH = 80;

/**
 * The pager pinned to the bottom of a reader (azkar, duas, hadith): a raised previous button, the position between, and
 * the next action filling the rest. Previous comes first in the tree, so Arabic puts it on the right. A missing side is
 * disabled, not hidden. Sits above the home indicator.
 */
export function ReaderPager({
  previousLabel,
  nextLabel,
  position,
  positionLabel,
  hasPrevious,
  hasNext,
  onPrevious,
  onNext,
  testID = 'reader-pager',
}: {
  previousLabel: string;
  nextLabel: string;
  /** The place being read, as text (for example «٣ من ١٠»). Leave it out when the page's header says it. */
  position?: string;
  /** Read by a screen reader instead of the visible position. */
  positionLabel?: string;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const tone = theme.name === 'dark' ? 'gold' : 'brand';

  return (
    <View
      style={{
        alignItems: 'center',
        flexDirection: 'row',
        gap: 12,
        paddingBottom: insets.bottom + theme.space[4],
        paddingTop: 12,
      }}
      testID={testID}
    >
      <IconButton
        disabled={!hasPrevious}
        icon={PREVIOUS}
        label={previousLabel}
        mirrorInRtl
        onPress={onPrevious}
        testID={`${testID}-previous`}
        variant="raised"
      />
      {position === undefined ? null : (
        <UiText
          accessibilityLabel={positionLabel}
          accessibilityRole="text"
          align="center"
          style={{ minWidth: POSITION_MIN_WIDTH }}
          testID={`${testID}-position`}
          tone="muted"
          variant="caption"
        >
          {position}
        </UiText>
      )}
      <View style={{ flex: 1 }}>
        <V2PillButton
          disabled={!hasNext}
          fullWidth
          label={nextLabel}
          onPress={onNext}
          testID={`${testID}-next`}
          tone={tone}
        />
      </View>
    </View>
  );
}
