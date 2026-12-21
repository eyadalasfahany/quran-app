import { Fragment } from 'react';
import { Text } from 'react-native';

import { formatNumber } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { QuranText } from '@/shared/ui';

import type { WordRecord } from '../data/words';

/**
 * The ayah in the Quran font, exactly as stored, with the words that have a word meaning shaded in the gold tint.
 * The characters never change: the words are joined with the same single spaces, and only the shading is added.
 * Without word records it shows the plain Uthmani text.
 */
export function HighlightedAyahText({
  words,
  textUthmani,
  highlighted,
  verseNumber,
  fontScale = 1,
  testID = 'highlighted-ayah-text',
}: {
  /** The ayah's words (char_type 'word') in position order. */
  words: readonly WordRecord[];
  textUthmani: string;
  /** The word positions to shade. */
  highlighted: ReadonlySet<number>;
  verseNumber: number;
  fontScale?: number;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <QuranText fontScale={fontScale} testID={testID} variant="quranPanel">
      {words.length === 0
        ? textUthmani
        : words.map((word, index) => (
            <Fragment key={word.position}>
              {index > 0 ? ' ' : null}
              {highlighted.has(word.position) ? (
                <Text style={{ backgroundColor: theme.colors.highlightGold }} testID={`${testID}-marked-${word.position}`}>
                  {word.textUthmani}
                </Text>
              ) : (
                word.textUthmani
              )}
            </Fragment>
          ))}
      {` ﴿${formatNumber(verseNumber, 'ar')}﴾`}
    </QuranText>
  );
}
