import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { readDarkAfterMaghrib, saveDarkAfterMaghrib } from '@/core/theme/appearance';
import { DEFAULT_MUSHAF } from '@/features/reader/mushafs';
import { ListRow, ToggleRow, UiText } from '@/shared/ui';

import { SettingsGroup } from './SettingsGroup';

export function ReadingSection({
  onPressMushaf,
  onPressAppearance,
  darkAfterMaghrib: controlledDark,
  onDarkAfterMaghribChange,
  mushafValue,
  appearanceValue,
  testID = 'reading-section',
}: {
  onPressMushaf?: () => void;
  onPressAppearance?: () => void;
  darkAfterMaghrib?: boolean;
  onDarkAfterMaghribChange?: (value: boolean) => void;
  mushafValue?: string;
  appearanceValue?: string;
  testID?: string;
}) {
  const { t } = useTranslation();
  const [internalDark, setInternalDark] = useState(() => readDarkAfterMaghrib());

  const isDarkAfterMaghrib = controlledDark ?? internalDark;

  const handleDarkToggle = (val: boolean) => {
    if (onDarkAfterMaghribChange) {
      onDarkAfterMaghribChange(val);
    } else {
      saveDarkAfterMaghrib(val);
      setInternalDark(val);
    }
  };

  return (
    <SettingsGroup testID={testID} title={t('settings.sections.reading')}>
      <ListRow
        chevron
        onPress={onPressMushaf}
        separator="line"
        testID="reading-mushaf-row"
        title={t('settings.reading.mushaf')}
        trailing={
          <UiText tone="muted" variant="subhead">
            {mushafValue ?? t(`reader.mushafs.${DEFAULT_MUSHAF}.name`)}
          </UiText>
        }
      />
      <ListRow
        chevron
        onPress={onPressAppearance}
        separator="line"
        testID="reading-appearance-row"
        title={t('settings.reading.appearance')}
        trailing={
          <UiText tone="muted" variant="subhead">
            {appearanceValue ?? t('settings.reading.appearanceValue')}
          </UiText>
        }
      />
      <ToggleRow
        onValueChange={handleDarkToggle}
        testID="dark-after-maghrib-toggle"
        title={t('settings.reading.darkAfterMaghrib')}
        value={isDarkAfterMaghrib}
      />
    </SettingsGroup>
  );
}
