import { type Href, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, ToggleRow, UiText, V2Card, type IconName } from '@/shared/ui';

import { useReaderSettings } from '../../settings';

const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };

/**
 * The tajweed colours switch and the link to their legend (ADR 0121), in the Reader settings sheet for Reading and
 * Focus. The switch writes the reader settings; the link opens the legend sheet.
 */
export function TajweedSetting() {
  const { t } = useTranslation();
  const theme = useTheme();
  const tajweed = useReaderSettings((state) => state.tajweed);
  const setTajweed = useReaderSettings((state) => state.setTajweed);

  return (
    <V2Card style={{ gap: theme.space[2] }} testID="reader-settings-tajweed">
      <ToggleRow
        onValueChange={setTajweed}
        subtitle={t('reader.settings.tajweedHint')}
        testID="reader-settings-tajweed-switch"
        title={t('reader.settings.tajweed')}
        value={tajweed}
      />
      <View style={{ alignSelf: 'flex-start' }}>
        <Pressable
          accessibilityLabel={t('reader.settings.tajweedLegend')}
          accessibilityRole="link"
          onPress={() => router.push('/tajweed-legend' as Href)}
          style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[1], minHeight: 44 }}
          testID="reader-settings-tajweed-legend"
        >
          <UiText tone="brand" variant="label" weight={600}>
            {t('reader.settings.tajweedLegend')}
          </UiText>
          <Icon color={theme.colors.brand} mirrorInRtl name={CHEVRON} size={theme.size.iconSm} />
        </Pressable>
      </View>
    </V2Card>
  );
}
