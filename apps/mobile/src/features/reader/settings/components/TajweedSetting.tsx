import { useTranslation } from 'react-i18next';

import { useTheme } from '@/core/theme';
import { ToggleRow, V2Card } from '@/shared/ui';

import { useReaderSettings } from '../../settings';
import { TajweedInfoButton } from './TajweedInfoButton';

/**
 * The tajweed colours switch in the Reader settings sheet for Reading and Focus (ADR 0121). The ⓘ beside the title opens
 * the colour legend, where each colour can be switched off.
 */
export function TajweedSetting() {
  const { t } = useTranslation();
  const theme = useTheme();
  const tajweed = useReaderSettings((state) => state.tajweed);
  const setTajweed = useReaderSettings((state) => state.setTajweed);

  return (
    <V2Card style={{ gap: theme.space[2] }} testID="reader-settings-tajweed">
      <ToggleRow
        onValueChange={setTajweed}
        subtitle={t('reader.settings.tajweedHint')}
        testID="reader-settings-tajweed-switch"
        title={t('reader.settings.tajweed')}
        titleAccessory={<TajweedInfoButton />}
        value={tajweed}
      />
    </V2Card>
  );
}
