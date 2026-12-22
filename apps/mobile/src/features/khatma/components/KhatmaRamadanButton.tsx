import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText, useContrastColors } from '@/shared/ui';

const CALENDAR: IconName = { ios: 'calendar', android: 'calendar_month' };

/** «استخدم مواعيد رمضان» (screens/, #KhatmaForm): a secondary pill that fills the start date and the days. */
export function KhatmaRamadanButton({
  onPress,
  testID = 'khatma-ramadan',
}: {
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        {
          alignItems: 'center',
          backgroundColor: theme.colors.surfaceRaised,
          borderColor: colors.cardStroke,
          borderRadius: 22,
          borderWidth: theme.stroke.hairline,
          flexDirection: 'row',
          gap: theme.space[2],
          justifyContent: 'center',
          minHeight: 44,
          paddingHorizontal: theme.space[4],
        },
        pressed ? { backgroundColor: colors.fillSecondary } : null,
      ]}
      testID={testID}
    >
      <Icon color={theme.colors.goldInk} name={CALENDAR} size={18} />
      <UiText tone="goldInk" variant="subhead" weight={600}>
        {t('khatma.form.ramadan')}
      </UiText>
    </Pressable>
  );
}
