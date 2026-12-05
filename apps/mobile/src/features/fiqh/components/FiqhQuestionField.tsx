// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { View, TextInput } from 'react-native';

import { useTheme } from '@/core/theme';
import { uiFontFamilies } from '@/core/theme/fonts';
import { UiText, uiTextProps, useContrastColors } from '@/shared/ui';

import { QUESTION_MAX } from '../hooks/useFiqhQuestion';

const FIELD_HEIGHT = 140;

/** The question box (frames: «سؤالك», «اكتب سؤالك هنا», the counter «0 / 500»). It takes at most 500 characters. */
export function FiqhQuestionField({
  label,
  placeholder,
  value,
  counter,
  editable = true,
  onChangeText,
  testID = 'fiqh-question',
}: {
  label: string;
  placeholder: string;
  value: string;
  counter: string;
  editable?: boolean;
  onChangeText: (text: string) => void;
  testID?: string;
}) {
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <View style={{ gap: theme.space[1] + 2 }} testID={testID}>
      <UiText style={{ marginHorizontal: theme.space[1] }} tone="muted" variant="subhead" weight={600}>
        {label}
      </UiText>
      <TextInput
        {...uiTextProps('body')}
        accessibilityLabel={label}
        editable={editable}
        maxLength={QUESTION_MAX}
        multiline
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.inkMuted}
        style={{
          backgroundColor: theme.colors.surfaceRaised,
          borderColor: colors.line,
          borderRadius: theme.radius.lg,
          borderWidth: theme.stroke.hairline,
          color: colors.ink,
          fontFamily: uiFontFamilies[400],
          fontSize: 17,
          height: FIELD_HEIGHT,
          lineHeight: 26,
          opacity: editable ? 1 : 0.6,
          paddingHorizontal: 14,
          paddingVertical: 12,
        }}
        testID={`${testID}-input`}
        textAlignVertical="top"
        value={value}
      />
      <View style={{ alignItems: 'flex-end', marginHorizontal: theme.space[1] }}>
        <UiText testID={`${testID}-counter`} tone="muted" variant="caption">
          {counter}
        </UiText>
      </View>
    </View>
  );
}
