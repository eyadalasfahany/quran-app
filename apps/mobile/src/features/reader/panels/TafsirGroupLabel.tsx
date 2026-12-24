import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/**
 * The «English tafsir» label that opens the English group in the chip row. Not tappable.
 */
export function TafsirGroupLabel({
  testID = 'tafsir-group-label',
}: {
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View
      style={{
        alignItems: 'center',
        flexShrink: 0,
        justifyContent: 'center',
        minHeight: theme.size.touchTarget,
      }}
      testID={testID}
    >
      <UiText accessibilityRole="header" numberOfLines={1} tone="muted" variant="label" weight={400}>
        {t('reader.tafsir.englishGroup')}
      </UiText>
    </View>
  );
}
