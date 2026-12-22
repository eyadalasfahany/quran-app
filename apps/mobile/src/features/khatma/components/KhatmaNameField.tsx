import { useTranslation } from 'react-i18next';
import { I18nManager, TextInput } from 'react-native';

import { useTheme } from '@/core/theme';
import { inputTextAlignment, uiTextProps, useContrastColors } from '@/shared/ui';

import { KHATMA_NAME_MAX } from '../khatma-form';

/**
 * The optional name of a khatma (screens/, #KhatmaForm): one line, up to 60 characters. The placeholder is the
 * automatic name («ختمة ٣٠ يومًا»), so an empty field still shows what the khatma will be called.
 */
export function KhatmaNameField({
  value,
  placeholder,
  onChangeText,
  testID = 'khatma-name-field',
}: {
  value: string;
  placeholder: string;
  onChangeText: (text: string) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <TextInput
      {...uiTextProps('body')}
      accessibilityLabel={t('khatma.form.name')}
      autoCorrect={false}
      maxLength={KHATMA_NAME_MAX}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={colors.inkMuted}
      returnKeyType="done"
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.cardStroke,
        borderRadius: theme.radius.tile,
        borderWidth: theme.stroke.hairline,
        color: theme.colors.ink,
        fontSize: 17,
        height: 52,
        paddingHorizontal: theme.space[4],
        // Starts at the layout's start (right in Arabic) whatever script the name is typed in.
        ...inputTextAlignment(I18nManager.isRTL),
      }}
      testID={testID}
      value={value}
    />
  );
}
