import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import { ToggleRow } from '@/shared/ui/ToggleRow';

import { chooseNews } from '../choose';
import { usePhonePermission } from '../hooks/use-phone-permission';
import { useNewsEnabled } from '../hooks/use-news-enabled';

/**
 * The «أخبار طيبة» switch in Settings (ADR 0134), off until the reader agrees. When the phone's notifications are blocked
 * the row explains it and opens the phone's settings on tap, and the switch never turns on.
 */
export function NewsRow({ separator }: { separator?: 'line' | 'strong' }) {
  const { t } = useTranslation();
  const permission = usePhonePermission();
  const enabled = useNewsEnabled();
  const blocked = permission === 'denied';
  const openPhoneSettings = () => {
    void Linking.openSettings();
  };

  return (
    <ToggleRow
      chevron={false}
      onPress={blocked ? openPhoneSettings : undefined}
      onValueChange={(on) => {
        if (blocked) {
          openPhoneSettings();
          return;
        }
        void chooseNews(on);
      }}
      separator={separator}
      subtitle={blocked ? t('news.row.blocked') : t('news.row.subtitle')}
      testID="news-row"
      title={t('news.row.title')}
      value={enabled && permission === 'granted'}
    />
  );
}
