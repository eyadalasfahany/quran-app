import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useLocale } from '@/core/i18n';

import { useMuhasabaDays } from '../hooks/useMuhasabaDays';
import { useMuhasabaSettings } from '../hooks/useMuhasabaSettings';
import { useMuhasabaToday } from '../hooks/useMuhasabaToday';
import { countText } from '../labels';
import { muhasabaHref } from '../routes';
import { MuhasabaHomeRow } from './MuhasabaHomeRow';

/** Today's count on Home, or nothing when the person took the row off Home or left every deed out. */
export function MuhasabaHomeSection() {
  const { settings } = useMuhasabaSettings();
  return settings.home ? <TodayRow /> : null;
}

function TodayRow() {
  const { t } = useTranslation();
  const locale = useLocale();
  const { days } = useMuhasabaDays([useMuhasabaToday()]);
  const day = days[0];
  if (day === undefined || day.total === 0) {
    return null;
  }
  return <MuhasabaHomeRow done={day.done === day.total} onPress={() => router.push(muhasabaHref.today)} value={countText(t, day.done, day.total, locale)} />;
}
