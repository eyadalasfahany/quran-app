import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Button } from '@/shared/ui/Button';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';

const ICONS = {
  offline: { ios: 'wifi.slash', android: 'wifi_off' },
  location: { ios: 'location.slash', android: 'location_off' },
  empty: { ios: 'mappin', android: 'location_off' },
  unavailable: { ios: 'location.slash', android: 'location_off' },
} as const satisfies Record<string, IconName>;

/**
 * The map cannot be shown: no connection, or location was refused. The rest of the app is unaffected.
 */
export function MosquesMapNotice({
  kind,
  onOpenSettings,
  onRetry,
  testID = 'mosques-notice',
}: {
  kind: 'offline' | 'location' | 'empty' | 'unavailable';
  onOpenSettings?: () => void;
  onRetry?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View
      accessibilityRole="summary"
      style={{ alignItems: 'center', flex: 1, gap: theme.space[3], justifyContent: 'center', paddingHorizontal: theme.space[8] }}
      testID={testID}
    >
      <Icon color={theme.colors.brand} name={ICONS[kind]} size={34} />
      <UiText accessibilityRole="header" align="center" variant="title">
        {t(`mosques.map.${kind}Title`)}
      </UiText>
      <UiText align="center" tone="muted" variant="subhead">
        {t(`mosques.map.${kind}Body`)}
      </UiText>
      {kind === 'location' && onOpenSettings ? (
        <Button label={t('common.openSettings')} onPress={onOpenSettings} testID={`${testID}-settings`} variant="primary" />
      ) : null}
      {kind === 'unavailable' && onRetry ? (
        <Button label={t('mosques.map.retry')} onPress={onRetry} testID={`${testID}-retry`} variant="primary" />
      ) : null}
    </View>
  );
}
