import { type ComponentRef, forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput } from 'react-native';

import { displayFontFamilies, useTheme } from '@/core/theme';
import { uiTextProps, useContrastColors } from '@/shared/ui';

import { SIBHA_LABEL_MAX } from '../data/model';

/** The label field's instance, for the ref that the edit button focuses. */
export type SibhaLabelInput = ComponentRef<typeof TextInput>;

/**
 * The optional label (screens/, #Sibha, SibhaV2): one centred line in Amiri Bold that the user types for this counter. The
 * app suggests no words; the muted placeholder only says the field is optional. The ref lets the edit button focus it, and
 * `onFocus`/`onBlur` tell the screen while the label is being edited, so a tap then does not count.
 */
export const SibhaLabelField = forwardRef<
  SibhaLabelInput,
  {
    value: string;
    onChangeText: (text: string) => void;
    onFocus?: () => void;
    onBlur?: () => void;
    testID?: string;
  }
>(function SibhaLabelField({ value, onChangeText, onFocus, onBlur, testID = 'sibha-label' }, ref) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <TextInput
      {...uiTextProps('body')}
      accessibilityLabel={t('sibha.labelA11y')}
      autoCorrect={false}
      maxLength={SIBHA_LABEL_MAX}
      onBlur={onBlur}
      onChangeText={onChangeText}
      onFocus={onFocus}
      placeholder={t('sibha.label')}
      placeholderTextColor={colors.inkMuted}
      ref={ref}
      returnKeyType="done"
      style={{
        color: theme.colors.ink,
        fontFamily: displayFontFamilies[700],
        fontSize: 30,
        lineHeight: 56,
        minHeight: theme.size.touchTarget,
        paddingHorizontal: theme.space[4],
        textAlign: 'center',
      }}
      testID={testID}
      value={value}
    />
  );
});
