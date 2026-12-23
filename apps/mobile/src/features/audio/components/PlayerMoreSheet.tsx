import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatNumber } from '@/core/i18n/numbers';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { SheetSurface } from '@/features/reader/components/ModalSheet';
import { UiText } from '@/shared/ui/UiText';

import { usePlayerPalette } from '../hooks/usePlayerPalette';
import { useSurahVerses } from '../hooks/useSurahVerses';
import { setRepeat } from '../player';
import { PLAYBACK_RATES, usePlayerStore } from '../playerStore';
import { PlayerChipGroup } from './PlayerChipGroup';
import { PlayerOverlay } from './PlayerOverlay';
import { PlayerRangeRow } from './PlayerRangeRow';
import { rangeText, type Translate } from './player-option-labels';

// The repeat counts the sheet offers (the frame: once, ×3, ×5, ∞). The repeat menu offers more.
const SHEET_REPEAT_COUNTS = [1, 3, 5, Infinity] as const;

/**
 * The «•••» sheet (ADR 0116 decision 5): the playback speed, the ayah range and the range's repeat count, in one card.
 * It is the app's sheet (ADR 0139), drawn in the player's overlay. The range picker is a separate sheet, so
 * the screen opens it after this one leaves (`onOpenRange`): two overlays cannot be open at once.
 */
export function PlayerMoreSheet({
  visible,
  versesCount,
  onClose,
  onOpenRange,
}: {
  visible: boolean;
  versesCount: number;
  onClose: () => void;
  onOpenRange: () => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const palette = usePlayerPalette();
  const rate = usePlayerStore((state) => state.rate);
  const setRate = usePlayerStore((state) => state.setRate);
  const repeat = usePlayerStore((state) => state.repeat);
  const activeVerseId = usePlayerStore((state) => state.activeVerseId);
  const chapterId = usePlayerStore((state) => state.chapterId);
  const verses = useSurahVerses(chapterId);
  const hasAyah = activeVerseId !== null;
  const card = {
    backgroundColor: theme.colors.surfaceRaised,
    borderColor: palette.line,
    borderRadius: theme.radius.lg,
    borderWidth: theme.stroke.hairline,
    overflow: 'hidden' as const,
  };

  if (!visible) {
    return null;
  }

  const rangeValue = rangeText(verses, repeat, versesCount, t as unknown as Translate, locale);
  const countText = (count: number) => (count === Infinity ? '∞' : count === 1 ? t('player.more.once') : `×${formatNumber(count, locale)}`);
  // Choosing a count repeats the range set, or the recited ayah alone (as the repeat menu does).
  const chooseCount = (count: number) => {
    const from = repeat?.fromVerseId ?? activeVerseId;
    const to = repeat?.toVerseId ?? activeVerseId;
    if (from !== null && to !== null) {
      setRepeat({ fromVerseId: from, toVerseId: to, count });
    }
  };

  // Not a React Native Modal: the player is itself a native modal, so the sheet is drawn in the player's overlay.
  return (
    <PlayerOverlay>
      <View style={StyleSheet.absoluteFill} testID="player-more-overlay">
        <SheetSurface
          header={({ close }) => (
            <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingStart: theme.space[2] }}>
              <UiText accessibilityRole="header" variant="title" weight={600}>
                {t('player.more.title')}
              </UiText>
              <Pressable
                accessibilityLabel={t('player.more.done')}
                accessibilityRole="button"
                onPress={close}
                style={{ alignItems: 'center', justifyContent: 'center', minHeight: theme.size.touchTarget, minWidth: theme.size.touchTarget, paddingHorizontal: theme.space[2] }}
                testID="player-more-done"
              >
                <UiText style={{ color: palette.accent }} variant="headline" weight={600}>
                  {t('player.more.done')}
                </UiText>
              </Pressable>
            </View>
          )}
          onClose={onClose}
          surface="surfacePage"
          testID="player-more-sheet"
        >
          {({ closeThen }) => (
          <View style={card}>
            <PlayerChipGroup
              chips={PLAYBACK_RATES.map((value) => ({ value, label: `×${formatNumber(value, locale)}` }))}
              onSelect={setRate}
              selected={rate}
              testID="player-more-speed"
              title={t('player.more.speed')}
              value={`×${formatNumber(rate, locale)}`}
            />
            <View style={{ backgroundColor: palette.line, height: theme.stroke.hairline }} testID="player-more-divider" />
            <PlayerRangeRow
              disabled={!hasAyah}
              onPress={() => closeThen(onOpenRange)}
              testID="player-option-range"
              title={t('player.more.range')}
              value={rangeValue}
            />
            <View style={{ backgroundColor: palette.line, height: theme.stroke.hairline }} />
            <PlayerChipGroup
              chips={SHEET_REPEAT_COUNTS.map((count) => ({ value: count, label: countText(count) }))}
              disabled={!hasAyah}
              onSelect={chooseCount}
              selected={repeat?.count ?? null}
              testID="player-more-repeat"
              title={t('player.more.repeat')}
              value={repeat === null ? t('player.repeat.off') : countText(repeat.count)}
            />
          </View>
          )}
        </SheetSurface>
      </View>
    </PlayerOverlay>
  );
}
