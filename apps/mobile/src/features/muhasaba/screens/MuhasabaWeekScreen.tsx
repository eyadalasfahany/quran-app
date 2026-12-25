import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { useHijriAdjustment } from '@/features/hijri/data/adjustment';
import { IconButton, UiText } from '@/shared/ui';

import { MuhasabaCredit } from '../components/MuhasabaCredit';
import { MuhasabaPage } from '../components/MuhasabaPage';
import { MuhasabaSummaryCard } from '../components/MuhasabaSummaryCard';
import { MuhasabaWeekGrid } from '../components/MuhasabaWeekGrid';
import { weekAverage } from '../data/day';
import { shiftDayKey, weekKeys, weekStartKey } from '../data/day-key';
import { weekLine } from '../dates';
import { useMuhasabaDays } from '../hooks/useMuhasabaDays';
import { useMuhasabaToday } from '../hooks/useMuhasabaToday';
import { muhasabaHref } from '../routes';

const PREVIOUS = { ios: 'chevron.left', android: 'chevron_left' } as const;
const NEXT = { ios: 'chevron.right', android: 'chevron_right' } as const;

/** «حصاد الأسبوع» (frame «MuhasabaWeek»): his table of a week, Saturday to Friday, back to the first week the person kept. */
export function MuhasabaWeekScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const [adjustDays] = useHijriAdjustment();
  const today = useMuhasabaToday();
  // Weeks before the current one, so the page turns to the new week with the day.
  const [back, setBack] = useState(0);
  const start = shiftDayKey(weekStartKey(today), -7 * back);
  const keys = weekKeys(start);
  const { days, firstDay } = useMuhasabaDays(keys);
  const average = weekAverage(days, firstDay, today) ?? 0;

  return (
    <MuhasabaPage subtitle={t('muhasaba.week.subtitle')} testID="muhasaba-week-screen" title={t('muhasaba.week.title')}>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2], justifyContent: 'space-between' }}>
        <IconButton
          disabled={start <= weekStartKey(firstDay ?? today)}
          icon={PREVIOUS}
          label={t('muhasaba.week.previous')}
          mirrorInRtl
          onPress={() => setBack((weeks) => weeks + 1)}
          testID="muhasaba-week-previous"
          variant="raised"
        />
        <UiText align="center" style={{ flex: 1 }} testID="muhasaba-week-range" variant="headline" weight={600}>
          {weekLine(keys[0]!, keys[6]!, locale, adjustDays)}
        </UiText>
        <IconButton
          disabled={back === 0}
          icon={NEXT}
          label={t('muhasaba.week.next')}
          mirrorInRtl
          onPress={() => setBack((weeks) => Math.max(0, weeks - 1))}
          testID="muhasaba-week-next"
          variant="raised"
        />
      </View>
      <MuhasabaSummaryCard
        line={t(back === 0 ? 'muhasaba.week.currentLine' : 'muhasaba.week.pastLine')}
        percent={average}
        testID="muhasaba-week-summary"
        title={t(back === 0 ? 'muhasaba.week.current' : 'muhasaba.week.past')}
      />
      <MuhasabaWeekGrid days={days} onOpenDay={(date) => router.push(muhasabaHref.day(date))} testID="muhasaba-week" today={today} />
      <UiText style={{ paddingHorizontal: 4 }} tone="muted" variant="caption">
        {t('muhasaba.week.note')}
      </UiText>
      <MuhasabaCredit />
    </MuhasabaPage>
  );
}
