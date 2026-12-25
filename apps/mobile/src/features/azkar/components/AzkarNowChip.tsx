import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/** The «الآن» mark on the session that is due now (the morning or the evening Azkar). Its text is read with the row's title. */
export function AzkarNowChip({ testID = 'azkar-now-chip' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View
      accessible={false}
      style={{
        backgroundColor: theme.colors.brand,
        borderRadius: theme.radius.pill,
        justifyContent: 'center',
        minHeight: theme.space[6],
        paddingHorizontal: theme.space[2],
      }}
      testID={testID}
    >
      <UiText style={{ color: theme.colors.onBrand }} variant="caption" weight={600}>
        {t('azkar.browse.now')}
      </UiText>
    </View>
  );
}
