import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { useHadithCatalog } from '@/features/hadith/hooks/hooks';
import { hadithHref } from '@/features/hadith/routes';
import { Icon, UiText } from '@/shared/ui';

import type { HadithRef } from '../data/steps';
import { PrayerGuideInstallButton } from './PrayerGuideInstallButton';

const SOURCE = { ios: 'text.book.closed', android: 'library_books' } as const;

/**
 * A hadith citation in the guide (ADR 0101): «collection · number» as a link that opens the hadith in the app's own
 * collection. With `offerInstall`, a collection that is in the catalogue but not installed also gets the download
 * button under it; with no catalogue entry (offline before the first sync) the link alone shows, and the reader shows
 * its own «غير متوفر» state.
 */
export function PrayerGuideHadithRef({
  hadith,
  offerInstall = true,
  testID,
}: {
  hadith: HadithRef;
  offerInstall?: boolean;
  testID: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const catalog = useHadithCatalog();
  const collection = t(`prayerGuide.sunnah.collections.${hadith.collection}`);
  const number = formatNumber(Number(hadith.cite), locale);
  const entry = catalog.find((candidate) => candidate.slug === hadith.collection);
  const install = offerInstall && entry !== undefined && !entry.installed ? entry : undefined;

  return (
    <>
      <Pressable
        accessibilityLabel={t('prayerGuide.sunnah.openHadith', { collection, number })}
        accessibilityRole="link"
        hitSlop={theme.space[2]}
        onPress={() => router.push(hadithHref.reader(hadith.collection, hadith.hadithNumber))}
        style={({ pressed }) => ({
          alignItems: 'center',
          flexDirection: 'row',
          gap: theme.space[2],
          minHeight: 28,
          opacity: pressed ? theme.opacity.pressed : 1,
        })}
        testID={testID}
      >
        <Icon color={theme.colors.brand} name={SOURCE} size={theme.size.iconSm} />
        <UiText tone="brand" variant="caption">
          {t('prayerGuide.sunnah.ref', { collection, number })}
        </UiText>
      </Pressable>
      {install === undefined ? null : (
        <PrayerGuideInstallButton
          collection={collection}
          onPress={() => router.push(hadithHref.downloads(install.resourceId))}
          testID={`${testID}-install`}
        />
      )}
    </>
  );
}
