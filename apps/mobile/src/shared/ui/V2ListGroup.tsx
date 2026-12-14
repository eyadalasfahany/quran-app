import { Children, Fragment, type ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';

// The hairline starts after the row's icon square and gap (16 + 40 + 12), so it lines up with the title.
const DIVIDER_INSET = 68;

/**
 * A Redesign v2 list group (ADR 0116): a raised surface with a 1 pt cardStroke and radius 24. Hairline dividers sit
 * between its rows, inset to the title's start edge.
 */
export function V2ListGroup({ children, testID }: { children: ReactNode; testID?: string }) {
  const theme = useTheme();
  const rows = Children.toArray(children);

  return (
    <View
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: theme.colors.cardStroke,
        borderRadius: theme.radius.hero,
        borderWidth: theme.stroke.hairline,
        overflow: 'hidden',
      }}
      testID={testID}
    >
      {rows.map((row, index) => (
        <Fragment key={index}>
          {index > 0 ? (
            <View
              style={{
                backgroundColor: theme.colors.cardStroke,
                height: theme.stroke.hairline,
                marginStart: DIVIDER_INSET,
              }}
              testID="v2-list-divider"
            />
          ) : null}
          {row}
        </Fragment>
      ))}
    </View>
  );
}
