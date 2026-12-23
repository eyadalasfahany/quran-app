import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';

import { useIsStarting } from '../hooks/useIsStarting';
import { useSurahVerses } from '../hooks/useSurahVerses';
import { usePlayerPalette } from '../hooks/usePlayerPalette';
import { usePlayerStore } from '../playerStore';
import { selectRemainingMinutes, useSleepTimerStore } from '../sleep-timer';
import { NEXT_AYAH_ICON, PAUSE_ICON, PLAY_ICON, PREVIOUS_AYAH_ICON, REPEAT_ICON, SLEEP_ICON } from './player-icons';
import { PlayerIconButton } from './PlayerIconButton';
import { PlayerRepeatMenu } from './PlayerRepeatMenu';
import { PlayerSleepMenu } from './PlayerSleepMenu';
import { repeatLabels, rangeText, sleepLabels, type Translate } from './player-option-labels';

type OpenMenu = 'repeat' | 'sleep' | null;

// The transport row (ADR 0116 decision 5): repeat at the start, previous, the play disc, next, and the sleep timer at
// the end. Repeat and sleep open their menus; a set repeat and an armed sleep timer tint their glyph with the accent.
// The row follows the layout direction, so Arabic shows next on the left. The play triangle never flips (ADR 0029).
// Ayah steps stay disabled until audio-to-ayah timings exist.
export function PlayerTransport({
  isPlaying,
  stepsEnabled,
  onPrevious,
  onNext,
  onTogglePlay,
  versesCount,
}: {
  isPlaying: boolean;
  stepsEnabled: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onTogglePlay: () => void;
  versesCount: number;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const palette = usePlayerPalette();
  // A start from any play control (before the file loads too) shows the pause glyph and the buffering ring.
  const starting = useIsStarting();
  const showPause = isPlaying || starting;
  // While a start is under way (and not yet playing), a tap does nothing; a loading file can still be paused.
  const ignoreTap = () => undefined;
  const togglePlay = isPlaying || !starting ? onTogglePlay : ignoreTap;

  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const repeat = usePlayerStore((state) => state.repeat);
  const chapterId = usePlayerStore((state) => state.chapterId);
  const verses = useSurahVerses(chapterId);
  const sleepMode = useSleepTimerStore((state) => state.mode);
  const remainingMinutes = useSleepTimerStore(selectRemainingMinutes);

  const rangeLabel = rangeText(verses, repeat, versesCount, t as unknown as Translate, locale);
  const repeatItem = repeatLabels(repeat, rangeLabel, t as unknown as Translate, locale);
  const sleepTitle = t('player.options.sleep');
  const sleep = sleepLabels(sleepMode, remainingMinutes, t as unknown as Translate, locale);
  const sleepAccessibilityLabel = sleep.armed ? t('player.options.sleepArmed', { title: sleepTitle, state: sleep.spoken }) : sleepTitle;
  const glassFill = palette.glassFill;

  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }} testID="player-transport">
      <PlayerIconButton
        background={glassFill}
        glyphColor={repeat !== null ? palette.accent : palette.ink}
        hitSize={44}
        glyphSize={19}
        icon={REPEAT_ICON}
        label={repeatItem.accessibilityLabel}
        onPress={() => setOpenMenu('repeat')}
        testID="player-option-repeat"
      />
      <PlayerIconButton
        background={glassFill}
        disabled={!stepsEnabled}
        glyphColor={palette.ink}
        glyphSize={22}
        hitSize={50}
        icon={PREVIOUS_AYAH_ICON}
        label={t('player.previousAyah')}
        mirrorInRtl
        onPress={onPrevious}
        testID="player-previous"
      />
      <PlayerIconButton
        gradient={[theme.colors.playGoldStart, theme.colors.playGoldEnd]}
        glyphColor={theme.colors.playerBg}
        glyphSize={28}
        hitSize={72}
        radius={36}
        icon={showPause ? PAUSE_ICON : PLAY_ICON}
        label={showPause ? t('player.pause') : t('player.play')}
        onPress={togglePlay}
        starting={starting}
        testID="player-toggle"
      />
      <PlayerIconButton
        background={glassFill}
        disabled={!stepsEnabled}
        glyphColor={palette.ink}
        glyphSize={22}
        hitSize={50}
        icon={NEXT_AYAH_ICON}
        label={t('player.nextAyah')}
        mirrorInRtl
        onPress={onNext}
        testID="player-next"
      />
      <PlayerIconButton
        background={glassFill}
        glyphColor={sleep.armed ? palette.accent : palette.ink}
        glyphSize={19}
        hitSize={44}
        icon={SLEEP_ICON}
        label={sleepAccessibilityLabel}
        onPress={() => setOpenMenu('sleep')}
        testID="player-option-sleep"
      />
      {openMenu === 'repeat' ? <PlayerRepeatMenu onClose={() => setOpenMenu(null)} visible /> : null}
      {openMenu === 'sleep' ? <PlayerSleepMenu onClose={() => setOpenMenu(null)} visible /> : null}
    </View>
  );
}
