// The narrowed answer's status row: «حسب المذهب الذي سألت عنه: الحنابلة», under the question (frame FiqhNarrowedAnswer).
// It replaces the searched row for a turn the server narrowed to the sources the question named (ADR 0107 follow-up).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText } from '@/shared/ui';

import type { FiqhBranch } from '../api/fiqh-api';

const CHECK: IconName = { ios: 'checkmark', android: 'check' };

export function FiqhNarrowedStatus({ branches, testID = 'fiqh-narrowed-status' }: { branches: FiqhBranch[]; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();

  const sources = branches.map((branch) => t(`fiqh.branch.${branch}`)).join(t('fiqh.narrowed.separator'));
  const sentence = t('fiqh.narrowed.status', { sources });

  return (
    <View
      accessibilityLabel={sentence}
      accessibilityRole="text"
      accessible
      style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2] }}
      testID={testID}
    >
      <Icon color={theme.colors.brand} name={CHECK} size={16} />
      <UiText style={{ lineHeight: 18 }} tone="muted" variant="caption" weight={400}>
        {sentence}
      </UiText>
    </View>
  );
}
