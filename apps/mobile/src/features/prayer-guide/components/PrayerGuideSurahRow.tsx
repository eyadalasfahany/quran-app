import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { router, type Href } from 'expo-router';

import { useTheme } from '@/core/theme';
import { Icon, UiText, V2Card, V2IconTile, type IconName } from '@/shared/ui';

import type { GuideSurahKey } from '../data/keys';

const BOOK: IconName = { ios: 'book', android: 'menu_book' };
const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };

/**
 * A surah to recite, by name only (ADR 0014: no Quran text here). Pressing it opens the surah's first verse in the reader.
 * A v2 card with the brand icon tile (ADR 0116).
 */
export function PrayerGuideSurahRow({ surah, testID = 'prayer-guide-surah' }: { surah: number; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const name = t(`prayerGuide.surahs.${String(surah) as GuideSurahKey}`);

  return (
    <V2Card
      accessibilityLabel={t('prayerGuide.openSurah', { name })}
      onPress={() => router.push(`/read/${surah}:1` as Href)}
      style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3], minHeight: 68 }}
      testID={testID}
    >
      <V2IconTile icon={BOOK} />
      <View style={{ flex: 1 }}>
        <UiText variant="displaySm">{name}</UiText>
      </View>
      <Icon color={theme.colors.inkMuted} mirrorInRtl name={CHEVRON} size={theme.size.iconMd} />
    </V2Card>
  );
}
