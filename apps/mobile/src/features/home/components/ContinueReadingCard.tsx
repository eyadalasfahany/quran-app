import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText, V2Card, V2PillButton } from '@/shared/ui';

import { pageOrnament } from '../art/home-v2-art';

import { HomeArt } from './HomeArt';

const PAGE = { height: 124, width: 92 } as const;
const PAGE_STACK = { height: 136, width: 104 } as const;

/**
 * Home's «تابع القراءة» card (frame «HomeV2», ADR 0116): a gold card with the surah in Amiri, the place («الآية · صفحة»),
 * a pill to continue, and a page drawn at the end. The page carries the surah name only, with no Quran text. The
 * whole card opens the reader, as it did before.
 */
export function ContinueReadingCard({
  surahName,
  ayah,
  page,
  juz,
  onPress,
  testID = 'home-continue-reading',
}: {
  surahName: string;
  ayah: number;
  page: number;
  juz: number;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;
  const locale = useLocale();
  const title = t('reader.surahTitle', { name: surahName });
  const place = t('home.place', { ayah: formatNumber(ayah, locale), juz: formatNumber(juz, locale), page: formatNumber(page, locale) });

  return (
    <V2Card
      accessibilityLabel={t('common.a11yTriple', { label: t('home.continueReading'), title, detail: place })}
      onPress={onPress}
      style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[4], paddingEnd: 20, paddingStart: 16, paddingVertical: 18 }}
      testID={testID}
      variant="gold"
    >
      <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
        <UiText style={{ color: colors.gold }} variant="caption" weight={500}>
          {t('home.continueReading')}
        </UiText>
        <UiText style={{ fontSize: 26, lineHeight: 32 }} testID={`${testID}-title`} variant="displaySm">
          {title}
        </UiText>
        <UiText tone="muted" variant="caption">
          {place}
        </UiText>
        <View style={{ height: 8 }} />
        <V2PillButton decorative label={t('home.continue.button')} onPress={onPress} testID={`${testID}-button`} />
      </View>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: PAGE_STACK.height, width: PAGE_STACK.width }}>
        <View
          style={{
            backgroundColor: colors.highlightGold,
            borderRadius: 8,
            height: PAGE.height,
            left: 5,
            position: 'absolute',
            top: 10,
            transform: [{ rotate: '6deg' }],
            width: PAGE.width,
          }}
        />
        <View
          style={{
            backgroundColor: colors.surfaceRaised,
            borderRadius: 8,
            height: PAGE.height,
            left: 4,
            overflow: 'hidden',
            position: 'absolute',
            top: 3,
            transform: [{ rotate: '-3deg' }],
            width: PAGE.width,
          }}
        >
          <HomeArt height={PAGE.height} width={PAGE.width} xml={pageOrnament} />
          <UiText
            // As the frame (HomeV2): «سورة …» in Amiri and the hero gold, on the art's green band.
            style={{ color: colors.heroAccent, fontSize: 8, left: 14, lineHeight: 12, position: 'absolute', textAlign: 'center', top: 15.5, width: 64 }}
            variant="displaySm"
            weight={400}
          >
            {title}
          </UiText>
        </View>
      </View>
    </V2Card>
  );
}
