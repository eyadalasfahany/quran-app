import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText } from '@/shared/ui';

const DONE: IconName = { ios: 'checkmark.circle', android: 'check_circle' };
const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };
const MARK_SIZE = 18;

/** «محاسبة اليوم» as a row of Home's «تقدّم اليوم» (frame «HomeV3»): its mark, its count, and the way in. */
export function MuhasabaHomeRow({ value, done, onPress, testID = 'home-muhasaba' }: { value: string; done: boolean; onPress: () => void; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;

  return (
    <Pressable
      accessibilityLabel={t('common.a11yPair', { label: t('muhasaba.title'), title: value })}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2], minHeight: theme.size.touchTarget }, pressed ? { opacity: theme.opacity.pressed } : null]}
      testID={testID}
    >
      {done ? (
        <Icon color={colors.gold} name={DONE} size={MARK_SIZE} />
      ) : (
        <View style={{ borderColor: colors.gold, borderRadius: MARK_SIZE / 2, borderWidth: 1.5, height: MARK_SIZE, width: MARK_SIZE }} />
      )}
      <UiText style={{ flex: 1, minWidth: 0 }} variant="subhead" weight={500}>
        {t('muhasaba.title')}
      </UiText>
      <UiText tone="muted" variant="caption">
        {value}
      </UiText>
      <Icon color={colors.inkMuted} mirrorInRtl name={CHEVRON} size={14} />
    </Pressable>
  );
}
