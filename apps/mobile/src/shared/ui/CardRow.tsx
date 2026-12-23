import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

import { useTheme } from '@/core/theme';

import type { RowPosition } from './row-position';
import { useContrastColors } from './useContrastColors';

/**
 * One row of a list group in a virtualised list: V2ListGroup's look, cut into rows. The rows of a group form one card with no
 * gap between them: the first draws the top edge and corners, the last the bottom, the ones between draw the sides only.
 */
export function CardRow({
  position,
  divider = false,
  children,
  style,
  testID,
}: {
  position: RowPosition;
  /** A hairline under every row but the last. */
  divider?: boolean;
  children: ReactNode;
  style?: ViewStyle;
  testID?: string;
}) {
  const theme = useTheme();
  // The stroke strengthens under Increase Contrast (ADR 0012).
  const stroke = useContrastColors().cardStroke;
  const top = position === 'first' || position === 'only';
  const bottom = position === 'last' || position === 'only';

  return (
    <View
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderBottomLeftRadius: bottom ? theme.radius.hero : 0,
        borderBottomRightRadius: bottom ? theme.radius.hero : 0,
        borderBottomWidth: bottom || divider ? theme.stroke.hairline : 0,
        borderColor: stroke,
        borderLeftWidth: theme.stroke.hairline,
        borderRightWidth: theme.stroke.hairline,
        borderTopLeftRadius: top ? theme.radius.hero : 0,
        borderTopRightRadius: top ? theme.radius.hero : 0,
        borderTopWidth: top ? theme.stroke.hairline : 0,
        overflow: 'hidden',
        ...style,
      }}
      testID={testID}
    >
      {children}
    </View>
  );
}
