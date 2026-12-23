// Frame FiqhChatAnswerLinks (screens/frames/fiqh): one reference button under a quote.
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

const PILL_HEIGHT = 26;
// The 44 pt hit area (HIG): the chip is at least this tall and wide, the pill sits centred in it.
const HIT_SIZE = 44;

/**
 * A reference button («آية · …», «حديث · …») in the style of FiqhCitationChip, with a 44 pt hit area. Pressed, it takes
 * the fill-secondary background and the brand border, as in the frame.
 */
export function FiqhLinkChip({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  const theme = useTheme();
  const colors = useContrastColors();
  const [pressed, setPressed] = useState(false);

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={{ alignSelf: 'flex-start', justifyContent: 'center', minHeight: HIT_SIZE, minWidth: HIT_SIZE }}
      testID={testID}
    >
      <View
        style={{
          backgroundColor: pressed ? theme.colors.fillSecondary : theme.colors.surfaceRaised,
          borderColor: pressed ? theme.colors.brand : colors.cardStroke,
          borderRadius: theme.radius.pill,
          borderWidth: theme.stroke.hairline,
          height: PILL_HEIGHT,
          justifyContent: 'center',
          paddingHorizontal: 10,
        }}
        testID={testID === undefined ? undefined : `${testID}-pill`}
      >
        <UiText style={{ lineHeight: 18 }} tone="muted" variant="caption" weight={400}>
          {label}
        </UiText>
      </View>
    </Pressable>
  );
}
