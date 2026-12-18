import { View } from 'react-native';

import { uiFontFamilies, useTheme } from '@/core/theme';
import { arabicTextDirection, QuranText, UiText } from '@/shared/ui';

import { passageMetrics } from './passage-metrics';

/**
 * One word of the ayah in gold, with its meaning beneath it in the tafsir passage's body font, size and leading.
 * The screen reader hears the word, then the meaning.
 */
export function WordMeaningEntry({
  word,
  meaning,
  wordLabel,
  fontScale = 1,
  bodyFontSize,
  testID = 'word-meaning-entry',
}: {
  /** The quoted word, exactly as in the source. */
  word: string;
  /** The meaning, exactly as in the source. */
  meaning: string;
  // What a screen reader says for the word (the Imla'i spelling); the word itself when absent.
  wordLabel?: string;
  fontScale?: number;
  /** The body style's size; the passage uses the same value (17 when absent). */
  bodyFontSize?: number;
  testID?: string;
}) {
  const theme = useTheme();
  // The tafsir passage's size and leading: the theme's body size unless one is given.
  const { fontSize, lineHeight } = passageMetrics(bodyFontSize ?? theme.text.body?.fontSize, fontScale);

  return (
    <View
      accessibilityLabel={`${wordLabel ?? word}، ${meaning}`}
      accessible
      style={{ gap: theme.space[1] }}
      testID={testID}
    >
      <QuranText fontScale={fontScale} style={{ color: theme.colors.gold }} testID={`${testID}-word`} variant="quranWord">
        {word}
      </QuranText>
      <UiText
        style={{
          ...arabicTextDirection,
          color: theme.colors.ink,
          fontFamily: uiFontFamilies[400],
          fontSize,
          lineHeight,
        }}
        testID={`${testID}-meaning`}
      >
        {meaning}
      </UiText>
    </View>
  );
}
