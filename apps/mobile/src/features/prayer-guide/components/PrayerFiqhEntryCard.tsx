import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, UiText, useContrastColors } from '@/shared/ui';

const CHEVRON = { ios: 'chevron.right', android: 'chevron_right' } as const;

export function PrayerFiqhEntryCard({
  onPress,
  testID = 'prayer-fiqh-entry-card',
}: {
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <Pressable
      accessibilityLabel={t('prayerGuide.fiqh.entryA11y')}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.line,
        borderRadius: theme.radius.lg,
        borderWidth: theme.stroke.hairline,
        marginHorizontal: theme.space[4],
        opacity: pressed ? theme.opacity.pressed : 1,
        padding: theme.space[4],
      })}
      testID={testID}
    >
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3], minHeight: theme.size.touchTarget }}>
        <View style={{ flex: 1, gap: theme.space[1] }}>
          <UiText variant="subhead" weight={600}>
            {t('prayerGuide.fiqh.entryTitle')}
          </UiText>
          <UiText tone="muted" variant="caption">
            {t('prayerGuide.fiqh.entrySubtitle')}
          </UiText>
        </View>
        <Icon color={colors.inkMuted} mirrorInRtl name={CHEVRON} size={16} />
      </View>
    </Pressable>
  );
}