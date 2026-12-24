import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { QuranText, UiText, V2Card } from '@/shared/ui';

import { ayahOrnament } from '../art/home-v2-art';

import { AyahOfTheDayButton } from './AyahOfTheDayButton';
import { HomeArt } from '@/shared/ui/HomeArt';

const OPEN_ICON = { ios: 'book', android: 'menu_book' } as const;
const SAVE_ICON = { ios: 'bookmark', android: 'bookmark' } as const;
const SAVED_ICON = { ios: 'bookmark.fill', android: 'bookmark_added' } as const;

/**
 * The «آية اليوم» card at the foot of Home (frame «HomeV2», ADR 0116): a gold card with the day's ayah in the Quran
 * font, exactly as stored, a diamond divider, and a row with the chip, the surah and ayah number, and two 44 pt
 * icon buttons. The ayah is never trimmed or re-wrapped; the card does not show a next-ayah control.
 */
export function AyahOfTheDayCard({
  verseKey,
  text,
  surahName,
  ayahNumber,
  face,
  ayahLabel,
  onOpen,
  onSave,
  saved = false,
}: {
  verseKey: string;
  text: string;
  surahName: string;
  ayahNumber: number;
  /** The riwayah's font family for `text` (ADR 0100). Omitted, the text is Hafs. */
  face?: string;
  /** The riwayah's own ayah numbers, shown in place of the Hafs number («٢٥٣–٢٥٤»). */
  ayahLabel?: string;
  onOpen: () => void;
  /** Toggles the bookmark for this ayah. The button is left out when this is not given. */
  onSave?: () => void;
  /** Whether the ayah is already saved, so the save button shows as on. */
  saved?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;
  const locale = useLocale();
  const ayah = ayahLabel ?? formatNumber(ayahNumber, locale);
  const title = t('home.ayahOfTheDay.title');
  const place = t('home.ayahOfTheDay.place', { ayah, surah: surahName });
  const testID = `home-ayah-of-the-day-${verseKey}`;

  return (
    <V2Card
      accessibilityLabel={t('common.a11yTriple', { detail: ayah, label: title, title: surahName })}
      style={{ alignItems: 'center', gap: theme.space[2], paddingBottom: 12, paddingHorizontal: 22, paddingTop: 14 }}
      testID={testID}
      variant="gold"
    >
      <HomeArt height={150} style={{ left: -49, position: 'absolute', top: -45 }} width={150} xml={ayahOrnament} />
      {/* The ornate brackets frame the stored text as separate children (frame «HomeV2»); the ayah itself is untouched,
          and the spoken label is the ayah alone. */}
      <QuranText accessibilityLabel={text} align="center" face={face} tone="brand" variant="quranPanel">
        {'﴿ '}
        {text}
        {' ﴾'}
      </QuranText>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
        <View style={{ backgroundColor: colors.gold, height: 1, opacity: 0.6, width: 28 }} />
        <View style={{ backgroundColor: colors.gold, height: 6, opacity: 0.6, transform: [{ rotate: '45deg' }], width: 6 }} />
        <View style={{ backgroundColor: colors.gold, height: 1, opacity: 0.6, width: 28 }} />
      </View>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2], justifyContent: 'space-between', width: '100%' }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2], flexShrink: 1 }}>
          <View style={{ backgroundColor: colors.highlightGold, borderRadius: theme.radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
            <UiText style={{ color: colors.goldInk }} variant="caption" weight={600}>
              {title}
            </UiText>
          </View>
          <UiText style={{ flexShrink: 1 }} tone="muted" variant="caption">
            {place}
          </UiText>
        </View>
        <View style={{ flexDirection: 'row', gap: theme.space[2] }}>
          <AyahOfTheDayButton icon={OPEN_ICON} label={t('home.ayahOfTheDay.open')} onPress={onOpen} testID={`${testID}-open`} />
          {onSave ? (
            <AyahOfTheDayButton
              icon={saved ? SAVED_ICON : SAVE_ICON}
              label={t('home.ayahOfTheDay.save')}
              onPress={onSave}
              selected={saved}
              testID={`${testID}-save`}
            />
          ) : null}
        </View>
      </View>
    </V2Card>
  );
}
