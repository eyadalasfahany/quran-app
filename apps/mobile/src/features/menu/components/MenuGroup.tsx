import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { V2GroupTitle } from '@/shared/ui';
import type { V2Tone } from '@/shared/ui';

/**
 * One titled block of the Menu (screens/frames/redesign-v2/MenuV3): a V2GroupTitle in the section's tone, then its
 * content (a V2ListGroup of rows, or a MenuGrid of cards). The block's testID sits on its container.
 */
export function MenuGroup({
  title,
  tone,
  testID,
  children,
}: {
  title: string;
  tone: V2Tone;
  testID: string;
  children: ReactNode;
}) {
  const theme = useTheme();

  return (
    <View style={{ gap: theme.space[3] }} testID={testID}>
      <V2GroupTitle testID={`${testID}-title`} title={title} tone={tone} />
      {children}
    </View>
  );
}
