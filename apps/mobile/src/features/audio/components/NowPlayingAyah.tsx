import { useRef, useState } from 'react';
import { Text, View, type ScrollViewInstance } from 'react-native';

import { useTheme } from '@/core/theme';
import { QuranText } from '@/shared/ui/QuranText';
import { UiText } from '@/shared/ui/UiText';

import { useAyahCardFollow } from '../hooks/useAyahCardFollow';
import { usePlayerPalette, type PlayerPalette } from '../hooks/usePlayerPalette';
import type { WordState } from '../player-view';
import { AyahScrollView } from './AyahScrollView';

export type AyahWord = { text: string; state: WordState };

// Amiri Quran at 25 pt with a 2.1 line height. The quranReading token is 27 pt, so scale it to 25; the line
// height follows the token's ratio. The Quran text is never truncated and never scales with the system size.
const AYAH_FONT_SCALE = 25 / 27;
const CARD_PADDING_VERTICAL = 14;
const CARD_GAP = 6;

/**
 * The ayah card while playing: words recited, the current word and the words still to come, each in its own
 * player token. The ayah text is the stored Uthmani text, unchanged. Hidden until audio-to-ayah timings exist.
 *
 * The card is as tall as its text. With `maxHeight` (the largest the column gives the card) it is that tall at most:
 * a longer text scrolls inside the card, and the counter stays pinned below. With `height` (the room the column gives
 * the card) the card is that tall: a shorter text sits centred, and a taller one scrolls. Without either the card is
 * as tall as its text, however tall that is. While `playing` and the text scrolls, the text follows the recited
 * word's line (useAyahCardFollow).
 */
export function NowPlayingAyah({
  words,
  counter,
  label,
  activeWord = null,
  playing = false,
  height,
  maxHeight,
}: {
  words: AyahWord[];
  counter: string;
  label: string;
  /** The engine's 1-based word position, or null before the first word. */
  activeWord?: number | null;
  playing?: boolean;
  /** The card's height in its column, when the column gives it one. Unset, the card is as tall as its text. */
  height?: number;
  /** The card's largest height in its column. Its text scrolls inside when the text is taller. */
  maxHeight?: number;
}) {
  const theme = useTheme();
  const palette = usePlayerPalette();
  const [textHeight, setTextHeight] = useState<number | null>(null);
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);
  const text = words.map((word) => word.text).join(' ');

  // The text scrolls when it is taller than the scroll view it sits in.
  const scrollable = textHeight !== null && viewportHeight !== null && textHeight > viewportHeight;

  const scrollRef = useRef<ScrollViewInstance>(null);
  const follow = useAyahCardFollow({ activeWord, label, playing, scrollable, scrollRef, text });

  return (
    <View
      style={[
        {
          alignItems: 'center',
          alignSelf: 'stretch',
          borderColor: palette.line,
          borderRadius: theme.radius.lg,
          borderWidth: theme.stroke.hairline,
          gap: CARD_GAP,
          paddingHorizontal: theme.space[4],
          paddingVertical: CARD_PADDING_VERTICAL,
        },
        height === undefined ? null : { height },
        maxHeight === undefined ? null : { maxHeight },
      ]}
      testID="now-playing-ayah"
    >
      <View
        style={{
          alignSelf: 'center',
          backgroundColor: palette.glassFill,
          borderColor: palette.glassStroke,
          borderRadius: theme.radius.pill,
          borderWidth: theme.stroke.hairline,
          paddingHorizontal: theme.space[3],
          paddingVertical: 2,
        }}
      >
        <UiText style={{ color: palette.accent }} testID="now-playing-counter" variant="label" weight={500}>
          {counter}
        </UiText>
      </View>
      <AyahScrollView
        contentContainerStyle={{ alignItems: 'center', flexGrow: 1, justifyContent: 'center' }}
        onLayout={(event) => {
          follow.onViewportLayout(event);
          setViewportHeight(event.nativeEvent.layout.height);
        }}
        onScroll={follow.onScroll}
        onScrollBeginDrag={follow.onScrollBeginDrag}
        onScrollEndDrag={follow.onScrollEndDrag}
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        style={[
          { alignSelf: 'stretch', flexGrow: 0, flexShrink: 0 },
          height === undefined ? null : { flexBasis: 0, flexGrow: 1, flexShrink: 1 },
          height === undefined && maxHeight !== undefined ? { flexShrink: 1 } : null,
        ]}
        testID="now-playing-scroll"
      >
        <QuranText
          accessibilityLabel={label}
          align="center"
          fontScale={AYAH_FONT_SCALE}
          onLayout={(event) => setTextHeight(event.nativeEvent.layout.height)}
          onTextLayout={follow.onTextLayout}
          variant="quranReading"
        >
          {words.map((word, index) => (
            <Text key={index} style={{ color: colorFor(word.state, palette) }}>
              {index > 0 ? ' ' : ''}
              {word.text}
            </Text>
          ))}
        </QuranText>
      </AyahScrollView>
    </View>
  );
}

function colorFor(state: WordState, palette: PlayerPalette): string {
  if (state === 'recited') {
    return palette.ink;
  }
  return state === 'current' ? palette.accent : palette.muted;
}
