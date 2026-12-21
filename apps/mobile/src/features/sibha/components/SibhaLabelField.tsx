import { useTranslation } from 'react-i18next';
import { I18nManager, Pressable, TextInput, View } from 'react-native';

import { displayFontFamilies, useTheme } from '@/core/theme';
import { Icon, type IconName, inputTextAlignment, uiTextProps, useContrastColors } from '@/shared/ui';

import { SIBHA_LABEL_MAX } from '../data/model';

const CLEAR: IconName = { ios: 'xmark', android: 'close' };

/**
 * The label field inside the label sheet (screens/, #Sibha, SibhaV2LabelSheet): a 52 pt card with a 1.5 pt brand edge, one
 * line in Amiri Bold 20. A clear button at the end empties it while there is text. The app suggests no words; the muted
 * placeholder only says the field is optional.
 */
export function SibhaLabelField({
  value,
  onChangeText,
  autoFocus = false,
  onSubmitEditing,
  testID = 'sibha-label-field',
}: {
  value: string;
  onChangeText: (text: string) => void;
  autoFocus?: boolean;
  onSubmitEditing?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <View
      style={{
        alignItems: 'center',
        borderColor: theme.colors.brand,
        borderRadius: theme.radius.card,
        borderWidth: 1.5,
        flexDirection: 'row',
        gap: 8,
        height: 52,
        paddingEnd: 8,
        paddingStart: 16,
        backgroundColor: theme.colors.surfacePage,
      }}
    >
      <TextInput
        {...uiTextProps('body')}
        accessibilityLabel={t('sibha.labelA11y')}
        autoCorrect={false}
        autoFocus={autoFocus}
        maxLength={SIBHA_LABEL_MAX}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmitEditing}
        placeholder={t('sibha.label')}
        placeholderTextColor={colors.inkMuted}
        returnKeyType="done"
        style={{
          color: theme.colors.ink,
          alignSelf: 'stretch',
          flex: 1,
          fontFamily: displayFontFamilies[700],
          fontSize: 20,
          // Amiri's tall ascent and Android's default padding pushed the line to the top of the field.
          includeFontPadding: false,
          paddingVertical: 0,
          textAlignVertical: 'center',
          // Starts at the layout's start (right in Arabic) whatever script the label is typed in.
          ...inputTextAlignment(I18nManager.isRTL),
        }}
        testID={testID}
        value={value}
      />
      {value === '' ? null : (
        <Pressable
          accessibilityLabel={t('sibha.clearLabel')}
          accessibilityRole="button"
          onPress={() => onChangeText('')}
          style={{ alignItems: 'center', height: 44, justifyContent: 'center', width: 44 }}
          testID={`${testID}-clear`}
        >
          <View
            style={{
              alignItems: 'center',
              backgroundColor: colors.line,
              borderRadius: 11,
              height: 22,
              justifyContent: 'center',
              width: 22,
            }}
          >
            <Icon color={theme.colors.surfaceRaised} name={CLEAR} size={12} testID={`${testID}-clear-icon`} />
          </View>
        </Pressable>
      )}
    </View>
  );
}
