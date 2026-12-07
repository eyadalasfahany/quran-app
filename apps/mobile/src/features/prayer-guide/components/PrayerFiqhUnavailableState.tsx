import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/shared/ui';

const ICON = { ios: 'book.closed', android: 'menu_book' } as const;

export function PrayerFiqhUnavailableState({ testID = 'prayer-fiqh-unavailable' }: { testID?: string }) {
  const { t } = useTranslation();

  return (
    <EmptyState
      body={t('prayerGuide.fiqh.unavailableBody')}
      icon={ICON}
      testID={testID}
      title={t('prayerGuide.fiqh.unavailableTitle')}
    />
  );
}