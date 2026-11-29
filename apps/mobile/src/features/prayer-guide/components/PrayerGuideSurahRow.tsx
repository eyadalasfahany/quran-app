import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';

import { useTheme } from '@/core/theme';
import { Icon, UiText, useContrastColors } from '@/shared/ui';

import type { GuideSurahKey } from '../data/keys';

const BOOK = { ios: 'book', android: 'menu_book' } as const;
const CHEVRON = { ios: 'chevron.right', android: 'chevron_right' } as const;

/**
 * A surah to recite, by name only (ADR 0014: no Quran text here). Pressing it opens the surah's first verse in the reader.
 */
export function PrayerGuideSurahRow({ surah, testID = 'prayer-guide-surah' }: { surah: number; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const name = t(`prayerGuide.surahs.${String(surah) as GuideSurahKey}`);

  return (
    <Pressable
      accessibilityLabel={t('prayerGuide.openSurah', { name })}
      accessibilityRole="button"
      onPress={() => router.push(`/read/${surah}:1` as Href)}
      style={({ pressed }) => ({
        alignItems: 'center',
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.line,
        borderRadius: theme.radius.lg,
        borderWidth: theme.stroke.hairline,
        flexDirection: 'row',
        gap: theme.space[3],
        minHeight: 56,
        opacity: pressed ? theme.opacity.pressed : 1,
        paddingHorizontal: theme.space[4],
      })}
      testID={testID}
    >
      <Icon color={theme.colors.brand} name={BOOK} size={theme.size.icon} />
      <View style={{ flex: 1 }}>
        <UiText variant="displaySm">{name}</UiText>
      </View>
      <Icon color={colors.inkMuted} mirrorInRtl name={CHEVRON} size={theme.size.iconMd} />
    </Pressable>
  );
}
