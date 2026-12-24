import { I18nManager, TextInput, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import { normalizeCode, CODE_LENGTH } from '../copy/code';

const BOX_HEIGHT = 58;

/**
 * The six-digit room code: six boxes drawn over one real `TextInput` (number pad). The input is what takes the taps,
 * the paste and the keyboard, so pasting six digits, Western or Arabic-Indic, fills every box at once, and anything that is
 * not a digit is dropped. The boxes are hidden from a screen reader; the input is the one element and says the whole code.
 * Always left to right.
 */
export function CodeField({
  value,
  onChangeText,
  onComplete,
  label,
  autoFocus = false,
  readOnly = false,
  testID = 'code-field',
}: {
  value: string;
  onChangeText: (code: string) => void;
  /** Called once, when the sixth digit arrives (typed or pasted): a code is sent by itself, not once per digit. */
  onComplete?: (code: string) => void;
  /** The field's name for a screen reader: «رمز الغرفة، ٦ أرقام». */
  label: string;
  autoFocus?: boolean;
  /** Shows a code that has already been found (the join screen). */
  readOnly?: boolean;
  testID?: string;
}) {
  const { colors } = useTheme();
  const locale = useLocale();
  const digits = normalizeCode(value);
  const cursor = Math.min(digits.length, CODE_LENGTH - 1);

  return (
    <View style={{ height: BOX_HEIGHT, direction: 'ltr' }}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={{ flex: 1, flexDirection: 'row', gap: 8 }}
      >
        {Array.from({ length: CODE_LENGTH }, (_, index) => {
          const digit = digits[index];
          const focused = !readOnly && index === cursor && digits.length < CODE_LENGTH;
          return (
            <View
              key={index}
              style={{
                alignItems: 'center',
                backgroundColor: colors.surfaceRaised,
                borderColor: focused ? colors.brand : colors.line,
                borderRadius: 16,
                borderWidth: focused ? 2 : 1.5,
                flex: 1,
                justifyContent: 'center',
              }}
            >
              <UiText align="center" style={{ fontSize: 28, lineHeight: 40 }} variant="displaySm">
                {digit === undefined ? '' : formatNumber(Number(digit), locale)}
              </UiText>
            </View>
          );
        })}
      </View>
      <TextInput
        accessibilityLabel={label}
        accessibilityValue={{ text: digits || undefined }}
        autoFocus={autoFocus}
        caretHidden
        editable={!readOnly}
        contextMenuHidden={false}
        keyboardType="number-pad"
        onChangeText={(text) => {
          const next = normalizeCode(text);
          onChangeText(next);
          if (next.length === CODE_LENGTH && digits.length < CODE_LENGTH) {
            onComplete?.(next);
          }
        }}
        style={{ bottom: 0, color: 'transparent', left: 0, position: 'absolute', right: 0, top: 0, textAlign: I18nManager.isRTL ? 'right' : 'left' }}
        testID={testID}
        value={digits}
      />
    </View>
  );
}
