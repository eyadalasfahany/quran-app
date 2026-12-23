import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import { useNavigation } from 'expo-router';

import { useTheme } from '@/core/theme';

import { setContentGutter } from './content-gutter-store';

export const CONTENT_COLUMN_MAX_WIDTH = 720;
// Single-column iPad screens that fill the window (the dashboard and zakat; the quiz later).
export const WIDE_COLUMN_MAX_WIDTH = 960;

// Outside a navigator (tests, a screen rendered alone) there is no navigation object: the column publishes on mount.
function useOptionalNavigation() {
  try {
    return useNavigation();
  } catch {
    return undefined;
  }
}

export function ContentColumn({
  children,
  gutter,
  maxWidth = CONTENT_COLUMN_MAX_WIDTH,
  testID,
}: {
  children: ReactNode;
  gutter?: number;
  /** The widest the column gets. The quiz and the lists use WIDE_COLUMN_MAX_WIDTH on an iPad (docs/plans/quiz.md §4.0). */
  maxWidth?: number;
  testID?: string;
}) {
  const theme = useTheme();
  const navigation = useOptionalNavigation();
  const resolvedGutter = gutter ?? theme.space[6];

  // Only the focused screen's gutter counts: the floating notices follow it (ADR 0085).
  useEffect(() => {
    const publish = () => setContentGutter(resolvedGutter);
    if (navigation?.isFocused?.() ?? true) publish();
    return navigation?.addListener?.('focus', publish);
  }, [navigation, resolvedGutter]);

  return (
    <View
      style={{
        alignSelf: 'center',
        flex: 1,
        maxWidth,
        paddingHorizontal: resolvedGutter,
        width: '100%',
      }}
      testID={testID}
    >
      {children}
    </View>
  );
}
