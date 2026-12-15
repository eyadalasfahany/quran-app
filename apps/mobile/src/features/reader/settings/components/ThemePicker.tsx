import { useTranslation } from 'react-i18next';

import { appearances, saveAppearance, type Appearance } from '@/core/theme';
import { SegmentedControl } from '@/shared/ui';

import { useAppearance } from '../useAppearance';
import { ThemeDot } from './ThemeDot';


export function ThemePicker({ testID = 'reader-theme' }: { testID?: string }) {
  const { t } = useTranslation();
  const appearance = useAppearance();

  return (
    <SegmentedControl<Appearance>
      label={t('reader.settings.themeLabel')}
      onChange={saveAppearance}
      options={appearances.map((option) => ({
        key: option,
        label: t(`reader.settings.themes.${option}`),
        leading: <ThemeDot appearance={option} />,
      }))}
      testID={testID}
      value={appearance}
    />
  );
}
