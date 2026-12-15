import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type LayoutChangeEvent } from 'react-native';

import { formatPlaybackClock } from '@/core/i18n/clock';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { GradientFill } from '@/shared/ui/GradientFill';
import { UiText } from '@/shared/ui/UiText';

import { usePlayerPalette } from '../hooks/usePlayerPalette';
import { useSeekDrag } from '../hooks/useSeekDrag';
import { SEEK_STEP_MS, steppedPosition } from '../player-view';

const HIT_HEIGHT = 44;
const TRACK_HEIGHT = 4;
const THUMB_SIZE = 16;

// The track fills from the start edge: the right in Arabic, the left in English. The fill is the gold gradient
// (goldBright to gold) and a 16 pt thumb sits at its end (ADR 0116). Elapsed time sits at the start, the total at the
// end. Both show once the duration is known and read 0:00 before that.
// A drag or an adjustable step seeks; the seek is sent on release. A seek with no known duration does nothing.
export function PlayerProgress({
  positionMs,
  durationMs,
  onSeek,
}: {
  positionMs: number;
  durationMs: number;
  onSeek: (positionMs: number) => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const palette = usePlayerPalette();
  const [width, setWidth] = useState(0);
  const canSeek = durationMs > 0;
  const drag = useSeekDrag({ width, positionMs, durationMs, canSeek, onSeek });
  const shown = drag.shownFraction;
  const percent = `${Math.round(shown * 100)}%`;
  const elapsed = formatPlaybackClock(canSeek ? drag.shownPositionMs : 0, locale);
  const total = formatPlaybackClock(durationMs, locale);

  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);

  return (
    <View style={{ alignSelf: 'stretch', gap: 6 }}>
      <View
        accessible
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        accessibilityLabel={t('player.progress')}
        accessibilityRole="adjustable"
        accessibilityState={{ disabled: !canSeek }}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(shown * 100), text: elapsed }}
        onAccessibilityAction={(event) => {
          if (!canSeek) {
            return;
          }
          const step = event.nativeEvent.actionName === 'increment' ? SEEK_STEP_MS : -SEEK_STEP_MS;
          onSeek(steppedPosition(positionMs, step, durationMs));
        }}
        onLayout={onLayout}
        style={{ height: HIT_HEIGHT, justifyContent: 'center' }}
        testID="player-progress"
        {...drag.responder}
      >
        <View
          testID="player-progress-track"
          style={{
            backgroundColor: palette.line,
            borderRadius: theme.radius.progress,
            flexDirection: 'row',
            height: TRACK_HEIGHT,
            overflow: 'hidden',
          }}
        >
          <View style={{ height: TRACK_HEIGHT, overflow: 'hidden', width: percent }} testID="player-progress-fill">
            {/* The gradient spans the whole track and the fill clips it: an Svg sized 100% of a width that changes every
                tick kept a stale size on Android and stopped short of the start edge. */}
            <View style={{ bottom: 0, position: 'absolute', start: 0, top: 0, width }} testID="player-progress-gradient">
              <GradientFill colors={[theme.colors.goldBright, theme.colors.gold]} />
            </View>
          </View>
        </View>
        <View
          style={{
            backgroundColor: palette.ink,
            borderRadius: THUMB_SIZE / 2,
            height: THUMB_SIZE,
            marginStart: -THUMB_SIZE / 2,
            position: 'absolute',
            start: percent,
            top: (HIT_HEIGHT - THUMB_SIZE) / 2,
            width: THUMB_SIZE,
          }}
          testID="player-progress-thumb"
        />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <UiText style={{ color: palette.muted }} testID="player-elapsed" variant="label" weight={400}>
          {elapsed}
        </UiText>
        <UiText style={{ color: palette.muted }} testID="player-total" variant="label" weight={400}>
          {total}
        </UiText>
      </View>
    </View>
  );
}
