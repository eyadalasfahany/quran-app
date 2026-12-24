import { useTranslation } from 'react-i18next';

import type { ViewMode } from '@/core/storage/view-mode';

import { SegmentedControl } from './SegmentedControl';

/** The grid or list switch above a list of tiles or rows (the Names, Azkar, Duas and Hadith lists). */
export function ViewModeSwitch({
  mode,
  onChange,
  testID = 'view-mode-switch',
}: {
  mode: ViewMode;
  onChange: (mode: ViewMode) => void;
  testID?: string;
}) {
  const { t } = useTranslation();

  return (
    <SegmentedControl
      label={t('ui.viewMode.label')}
      onChange={onChange}
      options={[
        { key: 'grid', label: t('ui.viewMode.grid') },
        { key: 'list', label: t('ui.viewMode.list') },
      ]}
      testID={testID}
      value={mode}
    />
  );
}
