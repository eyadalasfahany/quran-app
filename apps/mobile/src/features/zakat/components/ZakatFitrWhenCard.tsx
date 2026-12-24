import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Divider, UiText, V2Card } from '@/shared/ui';
import { PrayerReminderRow } from '@/features/settings/components/PrayerReminderRow';

import type { Madhhab } from '../data/types';

import { ZakatCardHeader } from './ZakatCardHeader';

const WHEN = { ios: 'clock', android: 'schedule' } as const;

/**
 * When the al-Fitr is due and may be given, per madhhab, and the seasonal reminder's bell (ADR 0144). Every madhhab but
 * Dar al-Ifta also gets the common line (zakatFitr.when.all).
 */
export function ZakatFitrWhenCard({ madhhab }: { madhhab: Madhhab }) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <V2Card style={{ gap: 12 }} testID="zakat-fitr-when">
      <ZakatCardHeader icon={WHEN} title={t('zakatFitr.when.title')} total={null} />
      <UiText tone="muted" variant="caption">
        {t(`zakatFitr.when.${madhhab}` as never)}
      </UiText>
      {madhhab === 'egypt' ? null : (
        <UiText tone="muted" variant="caption">
          {t('zakatFitr.when.all')}
        </UiText>
      )}
      <Divider />
      {/* The card's 16 pt padding is cancelled so the reminder row's inset lines it up with the card's text. */}
      <View style={{ marginHorizontal: -theme.space[4] }}>
        <PrayerReminderRow prayer="zakatFitr" subtitle={t('reminders.seasonal.zakatFitr')} />
      </View>
    </V2Card>
  );
}
