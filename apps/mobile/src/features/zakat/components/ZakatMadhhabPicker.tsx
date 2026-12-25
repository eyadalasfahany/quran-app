import { useTranslation } from 'react-i18next';

import { useWindowClass } from '@/core/layout/useWindowClass';
import { useTheme } from '@/core/theme';
import { SegmentedControl } from '@/shared/ui';

import { MADHHAB_ORDER } from '../data/madhhab-view';
import type { Madhhab } from '../data/types';

/** The madhhab segmented control. `value` is null until the user picks one; the five options scroll on a compact window. */
export function ZakatMadhhabPicker({ value, onChange }: { value: Madhhab | null; onChange: (madhhab: Madhhab) => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const scrollable = useWindowClass() === 'compact';
  const options = MADHHAB_ORDER.map((madhhab) => ({ key: madhhab, label: t(`zakat.madhhab.${madhhab}` as never) }));

  return (
    <SegmentedControl
      bleed={theme.space[4]}
      label={t('zakat.madhhab.label')}
      onChange={onChange}
      options={options}
      scrollable={scrollable}
      testID="zakat-madhhab"
      value={value}
    />
  );
}
