import { type Href, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui';

const INFO: IconName = { ios: 'info.circle', android: 'info' };

/**
 * The ⓘ beside the tajweed colours title (ADR 0121): opens the colour legend sheet. A 44 pt hit area around a 20 pt icon,
 * drawn in the brand colour; the negative margins keep the title line as tall as the title.
 */
export function TajweedInfoButton() {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <Pressable
      accessibilityLabel={t('reader.settings.tajweedLegend')}
      accessibilityRole="button"
      onPress={() => router.push('/tajweed-legend' as Href)}
      style={{ alignItems: 'center', height: 44, justifyContent: 'center', marginHorizontal: -8, marginVertical: -10, width: 44 }}
      testID="reader-settings-tajweed-info"
    >
      <Icon color={theme.colors.brand} name={INFO} size={20} />
    </Pressable>
  );
}
