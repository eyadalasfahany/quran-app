import { useTranslation } from 'react-i18next';

import { useLocale } from '@/core/i18n';
import { formatWeekdayDate } from '@/core/i18n/dates';

import type { SeasonalTimes, SeasonalRowKey } from '../data/seasonal-times';
import { formatPrayerTime } from '../data/time-format';

import { PrayerBell } from './PrayerBell';
import { PrayerTimeRow } from './PrayerTimeRow';
import { PrayerTimesCard } from './PrayerTimesCard';

/**
 * The Ramadan and Eid card on الصلاة, under today's times (ADR 0150). Rows: Taraweeh (a window, no clock time), Zakat
 * al-Fitr, the Eid prayer (its start), and the last third of the night. Each row shows only when `seasonal` says so.
 */
export function SeasonalTimesCard({ seasonal, testID = 'salah-seasonal' }: { seasonal: SeasonalTimes; testID?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();

  // Each row has its own bell, off until the user turns it on (ADR 0150).
  const row = (key: SeasonalRowKey, name: string, subtitle: string, time?: string) => (
    <PrayerTimeRow
      bell={<PrayerBell prayer={key} testID={`salah-bell-${key}`} />}
      key={key}
      name={name}
      prayerKey={key}
      subtitle={subtitle}
      testID={`${testID}-row-${key}`}
      time={time}
    />
  );

  return (
    <PrayerTimesCard note={seasonal.eid ? t('salah.seasonal.eid.note') : undefined} testID={testID} title={t(`salah.seasonal.title.${seasonal.title}`)}>
      {seasonal.taraweeh
        ? row('taraweeh', t('salah.seasonal.taraweeh.name'), t('salah.seasonal.taraweeh.detail'))
        : null}
      {seasonal.zakatFitr ? row('zakatFitr', t('salah.seasonal.zakatFitr.name'), t('salah.seasonal.zakatFitr.detail')) : null}
      {seasonal.eid
        ? row(
            'eid',
            t(`salah.seasonal.eid.${seasonal.eid.name}`),
            t('salah.seasonal.eid.detail', { date: formatWeekdayDate(seasonal.eid.start, locale) }),
            formatPrayerTime(seasonal.eid.start, locale),
          )
        : null}
      {row(
        'lastThird',
        t('salah.seasonal.lastThird.name'),
        t('salah.seasonal.lastThird.detail'),
        formatPrayerTime(seasonal.lastThird, locale),
      )}
    </PrayerTimesCard>
  );
}
