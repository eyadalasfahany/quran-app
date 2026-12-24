import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { QuranText, UiText, V2Card, V2PillButton } from '@/shared/ui';

import { pageOrnament } from '../art/home-v2-art';

import { HomeArt } from '@/shared/ui/HomeArt';

const PAGE = { height: 124, width: 92 } as const;
// The band's two diamonds sit on the label's centre, where any surah name has letters, so the page draws without them.
const pageOrnamentWithoutDiamonds = pageOrnament.replace(/<path id="Vector_4"[^>]*\/>\n?/, '');
const PAGE_STACK = { height: 136, width: 104 } as const;

/**
 * Home's «تابع القراءة» card (frame «HomeV2», ADR 0116): a gold card with the surah in Amiri, the place («الآية · صفحة»),
 * a pill to continue, and a page drawn at the end. The page shows the reading place's stored Quran text through
 * `QuranText` (ADR 0116 item 6), clipped by the page as in the frame, and the page number. The whole card opens the
 * reader, as it did before.
 *
 * `streak` is the optional reading-streak chip in the eyebrow row (frame «HomeStreakChip»). With a chip the card's body
 * is one button of its own, laid under the chip, so VoiceOver and TalkBack reach both: the card opens the reader, the chip
 * opens the rewards screen. Without it the card is the one button, as before.
 */
export function ContinueReadingCard({
  surahName,
  ayah,
  page,
  juz,
  text,
  face,
  ayahLabel,
  onPress,
  streak,
  testID = 'home-continue-reading',
}: {
  surahName: string;
  /** The stored text of the reading place's ayah, shown on the page thumbnail. */
  text?: string;
  /** The riwayah's font family for `text` (ADR 0100). Omitted, the text is Hafs. */
  face?: string;
  /** The riwayah's own ayah numbers for the place line («٢٥٣–٢٥٤»). Omitted, the Hafs ayah number. */
  ayahLabel?: string;
  ayah: number;
  page: number;
  juz: number;
  onPress: () => void;
  /** The reading-streak chip for the eyebrow row (StreakChip). Omitted, the card is one button as before. */
  streak?: ReactNode;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;
  const locale = useLocale();
  const title = t('reader.surahTitle', { name: surahName });
  const place = t('home.place', { ayah: ayahLabel ?? formatNumber(ayah, locale), juz: formatNumber(juz, locale), page: formatNumber(page, locale) });

  const eyebrow = (
    <UiText style={{ color: colors.gold }} variant="caption" weight={500}>
      {t('home.continueReading')}
    </UiText>
  );
  const titleText = (
    /* The display face's tall letters (آ, ل) need about 1.6× the size, or they reach into the caption above. */
    <UiText style={{ fontSize: 26, lineHeight: locale === 'ar' ? 42 : 32 }} testID={`${testID}-title`} variant="displaySm">
      {title}
    </UiText>
  );
  const placeText = (
    <UiText tone="muted" variant="caption">
      {place}
    </UiText>
  );
  const pill = <V2PillButton decorative label={t('home.continue.button')} onPress={onPress} testID={`${testID}-button`} />;
  const pageArt = (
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
        <HomeArt height={PAGE.height} width={PAGE.width} xml={pageOrnamentWithoutDiamonds} />
        <UiText
          // As the frame (HomeV2): «سورة …» in Amiri and the hero gold, centred on the art's green band (y 14 to 28),
          // at a fixed size so Dynamic Type never pushes it off the band.
          maxFontSizeMultiplier={1}
          style={{ color: colors.heroAccent, fontSize: 8, left: 14, lineHeight: 12, position: 'absolute', textAlign: 'center', top: 15, width: 64 }}
          variant="displaySm"
          weight={400}
        >
          {title}
        </UiText>
        {text ? (
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ height: 70, left: 11, overflow: 'hidden', position: 'absolute', top: 34, width: 70 }}
          >
            <QuranText align="justify" face={face} style={{ color: colors.ink, fontSize: 7, lineHeight: 13, opacity: 0.85 }} variant="quranResult">
              {text}
            </QuranText>
          </View>
        ) : null}
        <UiText
          maxFontSizeMultiplier={1}
          style={{ color: colors.goldInk, fontSize: 5, left: 41, lineHeight: 8, position: 'absolute', textAlign: 'center', top: 108, width: 10 }}
          weight={600}
        >
          {formatNumber(page, locale)}
        </UiText>
      </View>
    </View>
  );

  if (streak === undefined) {
    return (
      <V2Card
        accessibilityLabel={t('common.a11yTriple', { label: t('home.continueReading'), title, detail: place })}
        onPress={onPress}
        style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[4], paddingEnd: 20, paddingStart: 16, paddingVertical: 18 }}
        testID={testID}
        variant="gold"
      >
        <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
          {eyebrow}
          {titleText}
          {placeText}
          <View style={{ height: 8 }} />
          {pill}
        </View>
        {pageArt}
      </V2Card>
    );
  }

  // With the streak chip: the card's body is a button of its own, under the content, and the chip is a second button in
  // the eyebrow row. The content is not a touch target and is hidden from screen readers, so the two buttons are the
  // only things the touch and the reader reach. Touches on the empty space of the card fall through to the body.
  return (
    <V2Card
      style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[4], paddingEnd: 20, paddingStart: 16, paddingVertical: 18 }}
      testID={`${testID}-card`}
      variant="gold"
    >
      <Pressable
        accessibilityLabel={t('common.a11yTriple', { label: t('home.continueReading'), title, detail: place })}
        accessibilityRole="button"
        onPress={onPress}
        style={StyleSheet.absoluteFill}
        testID={testID}
      />
      <View pointerEvents="box-none" style={{ flex: 1, gap: 4, minWidth: 0 }}>
        <View pointerEvents="box-none" style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2], justifyContent: 'space-between' }}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
            {eyebrow}
          </View>
          <View pointerEvents="auto">{streak}</View>
        </View>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ gap: 4 }}>
          {titleText}
          {placeText}
          <View style={{ height: 8 }} />
          {pill}
        </View>
      </View>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
        {pageArt}
      </View>
    </V2Card>
  );
}
