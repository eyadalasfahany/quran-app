import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/core/theme';
import { withAlpha } from '@/core/theme/with-alpha';

import { GradientFill } from './GradientFill';

/**
 * The buttons pinned under a scrolling list (screens/, `.cs-pin`): the list fades into the page above them instead of
 * being cut. The fade takes no touches. Put it right after the scroll view, with no gap, and give the list's content
 * `space[8]` of bottom padding, so its last row clears the fade.
 */
export function PinnedFooter({ children, testID = 'pinned-footer' }: { children: ReactNode; testID?: string }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { surface } = theme.colors;

  return (
    <View style={{ gap: theme.space[2], paddingBottom: insets.bottom + theme.space[4] }} testID={testID}>
      <View
        pointerEvents="none"
        style={{ end: 0, height: theme.space[8], position: 'absolute', start: 0, top: -theme.space[8] }}
        testID={`${testID}-fade`}
      >
        <GradientFill colors={[withAlpha(surface, 0), surface]} direction="vertical" />
      </View>
      {children}
    </View>
  );
}
