import { useTranslation } from 'react-i18next';

import { SegmentedControl } from '@/shared/ui';
import type { Period } from '../stats/period';

const PERIODS: readonly Period[] = ['week', 'month', 'year', 'all'];

/** The period segment («أسبوع · شهر · عام · الكل»), a segmented control as the frame draws it. */
export function PeriodPicker({
  value,
  onChange,
  testID = 'period-picker',
}: {
  value: Period;
  onChange: (period: Period) => void;
  testID?: string;
}) {
  const { t } = useTranslation();

  return (
    <SegmentedControl<Period>
      label={t('myQuran.dashboard.period.label')}
      onChange={onChange}
      options={PERIODS.map((period) => ({ key: period, label: t(`myQuran.dashboard.period.${period}`) }))}
      testID={testID}
      value={value}
    />
  );
}
