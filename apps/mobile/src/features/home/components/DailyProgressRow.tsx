import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText } from '@/shared/ui';

const DONE: IconName = { ios: 'checkmark.circle', android: 'check_circle' };
// The row is one touch target tall, so a done row (not pressable) keeps the same height as an open one (frame «HomeV3»).
// The status mark is an 18 pt gold-outlined circle.
const MARK_SIZE = 18;

/**
 * One goal in Home's progress card: a status mark, the goal's name, and its count («٤ من ٢١ صفحة», «مكتمل»). A done
 * goal's mark is a gold check; an open one is an outlined gold circle. With `onPress` an open goal is a checkbox that
 * marks it done by hand; a done goal is not pressable.
 */
export function DailyProgressRow({
  label,
  value,
  done,
  onPress,
  testID = 'daily-progress-row',
}: {
  label: string;
  value: string;
  done: boolean;
  onPress?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;
  const pressable = onPress !== undefined && !done;
  const content = (
    <>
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
    </>
  );

  if (pressable) {
    return (
      <Pressable
        accessibilityHint={t('home.dailyProgress.markHint')}
        accessibilityLabel={t('common.a11yPair', { label, title: value })}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: false }}
        onPress={onPress}
        style={({ pressed }) => [
          { alignItems: 'center', flexDirection: 'row', gap: theme.space[2], minHeight: theme.size.touchTarget },
          pressed ? { opacity: theme.opacity.pressed } : null,
        ]}
        testID={testID}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View
      accessibilityLabel={t('common.a11yPair', { label, title: value })}
      accessibilityRole="text"
      accessibilityState={{ checked: done }}
      style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2], minHeight: theme.size.touchTarget }}
      testID={testID}
    >
      {content}
    </View>
  );
}
