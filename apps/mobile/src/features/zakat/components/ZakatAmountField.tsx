import { TextInput, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

/** One typed amount with its label above and its unit at the end (the frames' 48 pt field, radius 14). */
export function ZakatAmountField({
  label,
  value,
  onChangeText,
  unit,
  onFocus,
  onBlur,
  testID,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  unit: string;
  onFocus?: () => void;
  onBlur?: () => void;
  testID: string;
}) {
  const locale = useLocale();
  const theme = useTheme();
  const stroke = useContrastColors().cardStroke;

  return (
    <View style={{ flex: 1, gap: theme.space[2], minWidth: 0 }}>
      <UiText tone="muted" variant="caption">
        {label}
      </UiText>
      <View
        style={{
          alignItems: 'center',
          backgroundColor: theme.colors.surfacePage,
          borderColor: stroke,
          borderRadius: theme.radius.md,
          borderWidth: theme.stroke.hairline,
          flexDirection: 'row',
          gap: theme.space[2],
          minHeight: 48,
          paddingHorizontal: theme.space[4] - 2,
        }}
      >
        <TextInput
          accessibilityLabel={label}
          keyboardType="decimal-pad"
          onBlur={onBlur}
          onChangeText={onChangeText}
          onFocus={onFocus}
          placeholder={formatNumber(0, locale)}
          placeholderTextColor={theme.colors.inkMuted}
          style={[theme.text.subhead, { color: theme.colors.ink, flex: 1, minHeight: 44, paddingVertical: 0 }]}
          testID={testID}
          value={value}
        />
        <UiText tone="muted" variant="caption">
          {unit}
        </UiText>
      </View>
    </View>
  );
}
