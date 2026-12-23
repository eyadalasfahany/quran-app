// The composer at the bottom: notice line + text field + send button (ADR 0107).
// Frame FiqhAsk: field min height 48, radius 24, send button 48 × 48.
import { useTranslation } from 'react-i18next';
import { I18nManager, Pressable, TextInput, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText } from '@/shared/ui';
import { inputTextAlignment, uiTextProps } from '@/shared/ui/textStyles';

const SEND: IconName = { ios: 'arrow.up', android: 'arrow_upward' };
const FIELD_MIN_HEIGHT = 48;
const FIELD_RADIUS = 24;
const SEND_SIZE = 48;

export function FiqhComposer({
  canSend,
  disabled = false,
  limited = false,
  onChangeText,
  onSend,
  placeholder,
  value,
}: {
  /** Overrides the default rule (any non-blank text) when the caller knows more, e.g. the minimum length. */
  canSend?: boolean;
  disabled?: boolean;
  limited?: boolean;
  onChangeText: (text: string) => void;
  onSend: () => void;
  placeholder: string;
  value: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const sendable = !disabled && (canSend ?? value.trim().length > 0);

  return (
    <View style={{ gap: theme.space[2] }}>
      <UiText
        tone="muted"
        variant="caption"
        style={{ textAlign: 'center', paddingHorizontal: theme.space[1] }}
      >
        {t('fiqh.composer.notice')}
      </UiText>

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: theme.space[2] }}>
        <TextInput
          {...uiTextProps('body')}
          accessibilityLabel={t('fiqh.field.label')}
          editable={!disabled}
          maxLength={500}
          multiline
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={theme.colors.inkMuted}
          scrollEnabled
          style={[
            theme.text.body,
            {
              flex: 1,
              minHeight: FIELD_MIN_HEIGHT,
              maxHeight: 5 * 22 + 2 * 12, // ~5 lines + padding
              paddingHorizontal: theme.space[4],
              paddingVertical: theme.space[3],
              borderRadius: FIELD_RADIUS,
              backgroundColor: disabled ? theme.colors.fillSecondary : theme.colors.surfaceRaised,
              borderWidth: 1,
              borderColor: theme.colors.cardStroke,
              color: theme.colors.ink,
              ...inputTextAlignment(I18nManager.isRTL),
            },
          ]}
          value={value}
        />

        <Pressable
          accessibilityLabel={t('fiqh.composer.send')}
          accessibilityRole="button"
          accessibilityState={{ disabled: !sendable }}
          disabled={!sendable}
          onPress={onSend}
          style={({ pressed }) => ({
            width: SEND_SIZE,
            height: SEND_SIZE,
            borderRadius: SEND_SIZE / 2,
            backgroundColor: sendable ? theme.colors.brandSurface : theme.colors.fillSecondary,
            justifyContent: 'center',
            alignItems: 'center',
            opacity: pressed ? theme.opacity.pressed : 1,
          })}
        >
          <Icon
            color={sendable ? theme.colors.onBrandSurface : theme.colors.inkMuted}
            name={SEND}
            size={22}
          />
        </Pressable>
      </View>
    </View>
  );
}
