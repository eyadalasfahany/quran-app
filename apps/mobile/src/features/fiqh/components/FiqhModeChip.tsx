// The header chip that shows the answer mode, «سريع» or «مفصّل», and opens the mode menu (frame FiqhModePicker, ADR 0114).
import { useTranslation } from 'react-i18next';

import type { FiqhAnswerMode } from '../api/fiqh-api';

import { FiqhHeaderChip } from './FiqhHeaderChip';

export function FiqhModeChip({
  mode,
  onPress,
  testID = 'fiqh-mode-chip',
}: {
  mode: FiqhAnswerMode;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const name = t(`fiqh.mode.${mode}`);

  return <FiqhHeaderChip accessibilityLabel={t('fiqh.mode.chip', { mode: name })} label={name} onPress={onPress} testID={testID} />;
}
