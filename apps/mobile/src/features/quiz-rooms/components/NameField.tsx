import { TextInput, View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { uiFontFamilies, useTheme } from '@/core/theme';
import { inputTextAlignment } from '@/shared/ui/textStyles';
import { UiText } from '@/shared/ui/UiText';

export const NAME_MAX_LENGTH = 20;

/**
 * The optional name of a member: up to 20 characters, shown only to people in the room. `helper` is the line under it
 * (the frame's «يراه من في الغرفة فقط…»). Only spaces count as empty; the name is trimmed by the screen, not here.
 */
export function NameField({
  value,
  onChangeText,
  label,
  placeholder,
  helper,
  testID = 'name-field',
}: {
  value: string;
  onChangeText: (text: string) => void;
  label: string;
  placeholder?: string;
  helper?: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  const locale = useLocale();

  return (
    <View style={{ gap: 8 }}>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={NAME_MAX_LENGTH}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.inkMuted}
        returnKeyType="done"
        style={[
          {
            backgroundColor: colors.surfaceRaised,
            borderColor: colors.line,
            borderRadius: 16,
            borderWidth: 1,
            color: colors.ink,
            fontFamily: uiFontFamilies[400],
            fontSize: 16,
            minHeight: 50,
            paddingHorizontal: 16,
          },
          inputTextAlignment(locale === 'ar'),
        ]}
        testID={testID}
        value={value}
      />
      {helper ? (
        <UiText style={{ color: colors.inkMuted, fontSize: 12, lineHeight: 20 }} variant="caption">
          {helper}
        </UiText>
      ) : null}
    </View>
  );
}
