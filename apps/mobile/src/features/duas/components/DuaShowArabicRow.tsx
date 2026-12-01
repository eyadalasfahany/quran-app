import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { ToggleRow, useContrastColors } from '@/shared/ui';

/**
 * «Show Arabic» in the English Duas UI (screens/, #DuaSourcedDetailEnglish): a 52 pt bordered row with a switch. The
 * screen mounts it only in English; this component does not check the locale.
 */
export function DuaShowArabicRow({
  value,
  onValueChange,
  testID = 'dua-show-arabic-row',
}: {
  value: boolean;
  onValueChange: (value: boolean) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <View
      style={{
        backgroundColor: colors.surfaceRaised,
        borderColor: colors.line,
        borderRadius: 14,
        borderWidth: theme.stroke.hairline,
        minHeight: 52,
        overflow: 'hidden',
      }}
      testID={testID}
    >
      <ToggleRow onValueChange={onValueChange} testID={`${testID}-switch`} title={t('duas.sourced.showArabic')} value={value} />
    </View>
  );
}
