// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { View } from 'react-native';

import { useContrastColors, UiText } from '@/shared/ui';

/**
 * The question as the chat's first bubble (frame FiqhChatAnswer). Its corners are the frame's: 20 on three, 6 on the
 * bottom-left, which sits at the visual left of the bubble, and it sits at the start of the answer's column in RTL.
 */
export function FiqhQuestionBubble({ question, testID = 'fiqh-question-bubble' }: { question: string; testID?: string }) {
  const colors = useContrastColors();

  return (
    <View
      accessibilityLabel={question}
      accessibilityRole="text"
      style={{
        alignSelf: 'flex-end',
        backgroundColor: colors.brandSurface,
        borderBottomLeftRadius: 6,
        borderBottomRightRadius: 20,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        maxWidth: '78%',
        paddingHorizontal: 14,
        paddingVertical: 10,
      }}
      testID={testID}
    >
      <UiText style={{ lineHeight: 22 }} tone="onBrandSurface" variant="subhead" weight={600}>
        {question}
      </UiText>
    </View>
  );
}
