import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { useAzkarAvailable } from '@/features/azkar/data';
import { useDuasAvailable } from '@/features/duas/data/hooks';
import { useHijriAdjustment } from '@/features/hijri/data/adjustment';
import { IconButton, V2ListGroup, V2ListRow } from '@/shared/ui';

import { MuhasabaCredit } from '../components/MuhasabaCredit';
import { MuhasabaDay } from '../components/MuhasabaDay';
import { MuhasabaDayStrip } from '../components/MuhasabaDayStrip';
import { MuhasabaPage } from '../components/MuhasabaPage';
import { MuhasabaSummaryCard } from '../components/MuhasabaSummaryCard';
import { MuhasabaTableChoice } from '../components/MuhasabaTableChoice';
import { isDayKey, weekKeys, weekStartKey } from '../data/day-key';
import type { MuhasabaDayView } from '../data/day';
import { setMark } from '../data/repository';
import { dayLine, weekdayName } from '../dates';
import { useMuhasabaDays } from '../hooks/useMuhasabaDays';
import { useMuhasabaSettings } from '../hooks/useMuhasabaSettings';
import { useMuhasabaToday } from '../hooks/useMuhasabaToday';
import { countText } from '../labels';
import { muhasabaHref } from '../routes';

const EDIT = { ios: 'slider.horizontal.3', android: 'tune' } as const;

/**
 * «محاسبة اليوم» (frames «Muhasaba», «MuhasabaFriday», ADR 0153): the week's days, the day's percent, and its deeds in
 * sections. It opens on today, or on `date` from the week. Any day up to today can be corrected.
 */
export function MuhasabaScreen() {
  const { t } = useTranslation();
  const locale = useLocale();
  const [adjustDays] = useHijriAdjustment();
  const today = useMuhasabaToday();
  const { date } = useLocalSearchParams<{ date?: string }>();
  const { settings, update } = useMuhasabaSettings();
  const available = { azkar: useAzkarAvailable(), duas: useDuasAvailable() };
  // Null follows today, so a screen left open turns to the new day at Fajr.
  const [picked, setPicked] = useState<string | null>(isDayKey(date) ? date : null);
  const selected = picked === null || picked > today ? today : picked;
  const { days, totalsOf } = useMuhasabaDays(weekKeys(weekStartKey(selected)));
  const day = days.find((one) => one.date === selected);

  if (day === undefined) {
    return null;
  }

  const line = (view: MuhasabaDayView): string => {
    if (view.total === 0) {
      return t('muhasaba.nothing');
    }
    if (view.excused) {
      return t('muhasaba.excusedLine', { count: countText(t, view.done, view.total, locale) as never });
    }
    if (view.friday && view.done === 0) {
      return t('muhasaba.fridayLine');
    }
    return view.done === 0
      ? countText(t, 0, view.total, locale)
      : t('muhasaba.deedsDone', { deeds: t('muhasaba.setup.deeds', { count: view.done, formatted: formatNumber(view.done, locale) }), total: formatNumber(view.total, locale) });
  };

  return (
    <MuhasabaPage
      subtitle={dayLine(selected, locale, adjustDays)}
      testID="muhasaba-screen"
      title={t('muhasaba.title')}
      trailing={<IconButton icon={EDIT} label={t('muhasaba.edit')} onPress={() => router.push(muhasabaHref.setup)} testID="muhasaba-edit" variant="raised" />}
    >
      {settings.table === null ? <MuhasabaTableChoice onChoose={(table) => update({ ...settings, table })} /> : null}
      <MuhasabaDayStrip days={days} onSelect={(next) => setPicked(next === today ? null : next)} selected={selected} testID="muhasaba-days" today={today} />
      <MuhasabaSummaryCard line={line(day)} percent={day.percent} testID="muhasaba-summary" title={t('muhasaba.dayTitle', { day: weekdayName(selected, locale) })} />
      <MuhasabaDay
        available={available}
        day={day}
        isToday={selected === today}
        key={selected}
        onChange={(itemKey, done) => setMark(selected, itemKey, done)}
        table={settings.table}
        totals={totalsOf(selected)}
      />
      <V2ListGroup>
        <V2ListRow onPress={() => router.push(muhasabaHref.week)} subtitle={t('muhasaba.week.subtitle')} testID="muhasaba-open-week" title={t('muhasaba.week.title')} />
      </V2ListGroup>
      <MuhasabaCredit />
    </MuhasabaPage>
  );
}
