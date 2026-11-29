import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { IconButton, UiText } from '@/shared/ui';

const CLOSE = { ios: 'xmark', android: 'close' } as const;

/** The guide's header: close at the start edge, the centred title and «٥ من ١٦» under it. */
export function PrayerGuideTopBar({
  current,
  total,
  onClose,
  testID = 'prayer-guide-top-bar',
}: {
  current: number;
  total: number;
  onClose: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();

  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', paddingHorizontal: theme.space[4] }} testID={testID}>
      <IconButton icon={CLOSE} label={t('prayerGuide.close')} onPress={onClose} testID={`${testID}-close`} variant="plain" />
      <View style={{ alignItems: 'center', flex: 1 }}>
        <UiText accessibilityRole="header" align="center" variant="subhead" weight={600}>
          {t('prayerGuide.title')}
        </UiText>
        <UiText align="center" testID={`${testID}-progress`} tone="muted" variant="label" weight={400}>
          {t('prayerGuide.stepOf', { current: formatNumber(current, locale), total: formatNumber(total, locale) })}
        </UiText>
      </View>
      <View style={{ minWidth: theme.size.touchTarget }} />
    </View>
  );
}
