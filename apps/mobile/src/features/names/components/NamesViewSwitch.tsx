import { useTranslation } from 'react-i18next';

import { useTheme } from '@/core/theme';

import { SegmentedControl } from '@/shared/ui';

import type { NamesViewMode } from '../data/view-mode';

export function NamesViewSwitch({
  mode,
  onChange,
  testID = 'names-view-switch',
}: {
  mode: NamesViewMode;
  onChange: (mode: NamesViewMode) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <SegmentedControl
      onChange={onChange}
      options={[
        { key: 'grid', label: t('names.list.viewGrid') },
        { key: 'list', label: t('names.list.viewList') },
      ]}
      testID={testID}
      trackColor={theme.name === 'dark' ? theme.colors.surfaceRaised : undefined}
      value={mode}
    />
  );
}
