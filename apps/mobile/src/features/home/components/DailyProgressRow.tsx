import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText } from '@/shared/ui';

const DONE: IconName = { ios: 'checkmark.circle', android: 'check_circle' };
// The row is at least 36 pt tall (frame «HomeV2»); the status mark is an 18 pt gold-outlined circle.
const ROW_MIN_HEIGHT = 36;
const MARK_SIZE = 18;

/**
 * One goal in Home's progress card: a status mark, the goal's name, and its count («٤ من ٢١ صفحة», «مكتمل»). A done
 * goal's mark is a gold check; an open one is an outlined gold circle.
 */
export function DailyProgressRow({
  label,
  value,
  done,
  testID = 'daily-progress-row',
}: {
  label: string;
  value: string;
  done: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;

  return (
    <View
      accessibilityLabel={t('common.a11yPair', { label, title: value })}
      accessibilityRole="text"
      accessibilityState={{ checked: done }}
      style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2], minHeight: ROW_MIN_HEIGHT }}
      testID={testID}
    >
      {done ? (
        <Icon color={colors.gold} name={DONE} size={MARK_SIZE} />
      ) : (
        <View
          style={{ borderColor: colors.gold, borderRadius: MARK_SIZE / 2, borderWidth: 1.5, height: MARK_SIZE, width: MARK_SIZE }}
        />
      )}
      <UiText style={{ flex: 1, minWidth: 0 }} variant="subhead" weight={500}>
        {label}
      </UiText>
      <UiText tone="muted" variant="caption">
        {value}
      </UiText>
    </View>
  );
}
