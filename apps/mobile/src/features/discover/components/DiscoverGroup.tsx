import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { V2GroupTitle, V2ListGroup, type V2Tone } from '@/shared/ui';

/** A group title in its tone over one list group of rows (ADR 0116): Quran groups green, worship gold, the app neutral. */
export function DiscoverGroup({
  title,
  tone,
  children,
  testID,
}: {
  title: string;
  tone: V2Tone;
  children: ReactNode;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <View style={{ gap: theme.space[2] }} testID={testID}>
      <V2GroupTitle title={title} tone={tone} />
      <V2ListGroup>{children}</V2ListGroup>
    </View>
  );
}
