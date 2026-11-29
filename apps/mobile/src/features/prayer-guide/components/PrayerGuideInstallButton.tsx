import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, UiText } from '@/shared/ui';

const DOWNLOAD = { ios: 'arrow.down.circle', android: 'download' } as const;

/**
 * The pill under a citation whose collection is not installed yet (screens/frames/prayer-guide, PrayerGuideSunnah). It
 * opens the download sheet. 36 pt tall, with a hit slop that makes the touch target 44 pt.
 */
export function PrayerGuideInstallButton({
  collection,
  onPress,
  testID = 'prayer-guide-install',
}: {
  collection: string;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <Pressable
      accessibilityLabel={t('prayerGuide.sunnah.installLabel', { collection })}
      accessibilityRole="button"
      hitSlop={{ top: 4, bottom: 4 }}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        alignSelf: 'flex-start',
        backgroundColor: theme.colors.fillTrack,
        borderRadius: theme.radius.pill,
        flexDirection: 'row',
        gap: 6,
        minHeight: 36,
        opacity: pressed ? theme.opacity.pressed : 1,
        paddingHorizontal: 14,
      })}
      testID={testID}
    >
      <Icon color={theme.colors.brand} name={DOWNLOAD} size={theme.size.iconSm} />
      <UiText tone="brand" variant="caption" weight={600}>
        {t('prayerGuide.sunnah.install')}
      </UiText>
    </Pressable>
  );
}
