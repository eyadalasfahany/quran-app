import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatNumber } from '@/core/i18n/numbers';
import { useLocale } from '@/core/i18n/useLocale';
import { useSlideUp, useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import { usePlayerPalette } from '../hooks/usePlayerPalette';
import { usePlayerSheetExit } from '../hooks/usePlayerSheetExit';
import { useSurahVerses } from '../hooks/useSurahVerses';
import { setRepeat } from '../player';
import { PLAYBACK_RATES, usePlayerStore } from '../playerStore';
import { PlayerChipGroup } from './PlayerChipGroup';
import { PlayerOverlay } from './PlayerOverlay';
import { PlayerRangeRow } from './PlayerRangeRow';
import { rangeText, type Translate } from './player-option-labels';

// The repeat counts the sheet offers (the frame: once, ×3, ×5, ∞). The repeat menu offers more.
const SHEET_REPEAT_COUNTS = [1, 3, 5, Infinity] as const;
// The reader sheets' corner and grabber inset (features/reader/form-sheet.ts, SheetFrame), kept here so audio does not import reader.
const SHEET_RADIUS = 28;
const GRABBER_TOP = 10;

/**
 * The «•••» sheet (ADR 0116 decision 5): the playback speed, the ayah range and the range's repeat count, in one card.
 * It is a sheet drawn in the player (as the repeat and sleep menus are). The range picker is a separate sheet, so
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
  const insets = useSafeAreaInsets();
  const slide = useSlideUp();
  const exit = usePlayerSheetExit(onClose);
  const { dismiss } = exit;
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

  // Android back closes the sheet first.
  useEffect(() => {
    if (!visible) {
      return undefined;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      dismiss();
      return true;
    });
    return () => {
      subscription.remove();
    };
  }, [dismiss, visible]);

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
      <View style={styles.root} testID="player-more-overlay">
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.scrim }, exit.scrimStyle]}>
          <Pressable accessible={false} onPress={exit.dismiss} style={StyleSheet.absoluteFill} testID="player-more-scrim" />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          entering={slide.entering}
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, theme.space[2]) }, exit.sheetStyle]}
          testID="player-more-sheet"
        >
          {/* One sheet (the frame, PlayerV2More): a grabber, the title row, then one card of the three settings. */}
          <View
            style={{
              backgroundColor: theme.colors.surfacePage,
              borderColor: palette.line,
              borderRadius: SHEET_RADIUS,
              borderWidth: theme.stroke.hairline,
              gap: theme.space[2],
              paddingBottom: theme.space[3],
              paddingHorizontal: theme.space[3],
            }}
            testID="player-more-surface"
          >
          <View style={{ alignItems: 'center', paddingTop: GRABBER_TOP }}>
            <View
              style={{
                backgroundColor: palette.line,
                borderRadius: theme.size.grabberRadius,
                height: theme.size.grabberHeight,
                width: theme.size.grabberWidth,
              }}
              testID="player-more-grabber"
            />
          </View>
          <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingStart: theme.space[2] }}>
            <UiText accessibilityRole="header" variant="title" weight={600}>
              {t('player.more.title')}
            </UiText>
            <Pressable
              accessibilityLabel={t('player.more.done')}
              accessibilityRole="button"
              onPress={exit.dismiss}
              style={{ alignItems: 'center', justifyContent: 'center', minHeight: theme.size.touchTarget, minWidth: theme.size.touchTarget, paddingHorizontal: theme.space[2] }}
              testID="player-more-done"
            >
              <UiText style={{ color: palette.accent }} variant="headline" weight={600}>
                {t('player.more.done')}
              </UiText>
            </Pressable>
          </View>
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
              onPress={onOpenRange}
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
          </View>
        </Animated.View>
      </View>
    </PlayerOverlay>
  );
}

const styles = StyleSheet.create({
  root: { bottom: 0, justifyContent: 'flex-end', left: 0, position: 'absolute', right: 0, top: 0 },
  sheet: { gap: 8, paddingHorizontal: 8 },
});
