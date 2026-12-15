import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { useContrastColors, V2GroupTitle } from '@/shared/ui';

/**
 * A Settings group (ADR 0116): a neutral tone title over a raised list surface. The rows draw their own separators, so the
 * surface is the v2 list surface (radius 24, cardStroke) without V2ListGroup's dividers, which would double them.
 */
export function SettingsGroup({
  title,
  children,
  testID,
}: {
  title?: string;
  children: ReactNode;
  testID?: string;
}) {
  const theme = useTheme();
  // The stroke strengthens under Increase Contrast (ADR 0012).
  const strokeColor = useContrastColors().cardStroke;

  return (
    <View style={{ gap: theme.space[2] }} testID={testID}>
      {title ? <V2GroupTitle title={title} tone="neutral" /> : null}
      <View
        style={{
          backgroundColor: theme.colors.surfaceRaised,
          borderColor: strokeColor,
          borderRadius: theme.radius.hero,
          borderWidth: theme.stroke.hairline,
          overflow: 'hidden',
        }}
      >
        {children}
      </View>
    </View>
  );
}
