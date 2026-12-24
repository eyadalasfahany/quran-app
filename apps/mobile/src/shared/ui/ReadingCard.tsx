import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import { useContrastColors } from './useContrastColors';
import { V2Card } from './V2Card';

/**
 * The card a dhikr or a dua is read on (frames «AzkarReaderV2» and «DuaDetailV2», ADR 0149): the text and its source in
 * the middle, and the page's actions under a hairline. `fill` lets a short text take the height of the page, so the
 * actions stay at the bottom; the card grows past it with a long one, and nothing is cut.
 */
export function ReadingCard({
  children,
  actions,
  fill = false,
  testID = 'reading-card',
}: {
  children: ReactNode;
  actions?: ReactNode;
  fill?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const { cardStroke } = useContrastColors();

  return (
    <V2Card
      style={{ flexGrow: fill ? 1 : 0, gap: 14, paddingBottom: actions ? 12 : 22, paddingHorizontal: theme.space[5], paddingTop: 22 }}
      testID={testID}
    >
      <View style={{ flexGrow: 1, gap: 14, justifyContent: 'center' }} testID={`${testID}-body`}>
        {children}
      </View>
      {actions ? (
        <View
          style={{ borderColor: cardStroke, borderTopWidth: theme.stroke.hairline, paddingTop: theme.space[2] }}
          testID={`${testID}-actions`}
        >
          {actions}
        </View>
      ) : null}
    </V2Card>
  );
}
