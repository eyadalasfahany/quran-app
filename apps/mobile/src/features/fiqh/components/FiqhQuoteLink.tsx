// Frame FiqhChatAnswerLinks (screens/frames/fiqh): the underlined words of a quote; pressed, they take the highlight.
import { useState } from 'react';
import { Text } from 'react-native';

import { useTheme } from '@/core/theme';

/**
 * A linked run of a quote (ADR 0113). It is a nested Text, so it draws inside the quote's paragraph: underlined in the
 * brand colour, in the colour the focus gives its part (`color`). While pressed it takes the active highlight, as in the
 * frame. `label` is the accessible name («آية · …» or «حديث · …»); the screen reader still reads the whole quote, and
 * the chips under it are the 44 pt targets.
 */
export function FiqhQuoteLink({
  text,
  label,
  color,
  onPress,
  testID,
}: {
  text: string;
  label: string;
  color: string;
  onPress: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  const [pressed, setPressed] = useState(false);

  return (
    <Text
      accessibilityLabel={label}
      accessibilityRole="link"
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={{
        backgroundColor: pressed ? theme.colors.highlightActive : undefined,
        color,
        textDecorationColor: theme.colors.brand,
        textDecorationLine: 'underline',
        textDecorationStyle: 'solid',
      }}
      suppressHighlighting
      testID={testID}
    >
      {text}
    </Text>
  );
}
