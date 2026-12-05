// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText } from '@/shared/ui';

const CHECK: IconName = { ios: 'checkmark', android: 'check' };

/** «بحثنا في ٥ أقسام من الكتب»: a muted row under the question, with a brand check (frame FiqhChatAnswer). */
export function FiqhSearchedRow({ count, testID = 'fiqh-searched' }: { count: number; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();

  return (
    <View accessibilityRole="text" style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2] }} testID={testID}>
      <Icon color={theme.colors.brand} name={CHECK} size={16} />
      <UiText style={{ lineHeight: 18 }} tone="muted" variant="caption" weight={400}>
        {t('fiqh.searched', { count: formatNumber(count, locale) })}
      </UiText>
    </View>
  );
}
