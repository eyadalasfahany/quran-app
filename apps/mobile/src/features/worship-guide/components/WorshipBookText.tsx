import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { arabicTextDirection, ORNATE_CLOSE, ORNATE_OPEN, QuranText, UiText } from '@/shared/ui';

import type { BookBlock } from '../data/bookModel';
import { bookVerseKey } from '../data/bookVerses';

import { trimRunSpaces } from './bookRunText';

/**
 * The words of one chapter (ADR 0158), block by block, each run in its order. A words run is body text at line height 30,
 * drawn trimmed of its outer spaces (a run of only spaces is skipped); `s` blocks are semibold. A quoted verse is a centred
 * Quran line in the ornament, from the resolved map; a verse that did not resolve draws nothing. The text is selectable.
 */
export function WorshipBookText({
  blocks,
  verses,
  testID = 'worship-book-text',
}: {
  blocks: readonly BookBlock[];
  verses: ReadonlyMap<string, string>;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <View style={{ gap: theme.space[3] }} testID={testID}>
      {blocks.map((block, blockIndex) => (
        <View key={blockIndex} style={{ gap: theme.space[2] }} testID={`${testID}-block`}>
          {block.t.map((run, runIndex) => {
            if (typeof run === 'string') {
              const text = trimRunSpaces(run);
              if (text.length === 0) {
                return null;
              }
              return (
                <UiText
                  key={runIndex}
                  selectable
                  style={[arabicTextDirection, { lineHeight: 30 }]}
                  variant="body"
                  weight={block.k === 's' ? 600 : 400}
                >
                  {text}
                </UiText>
              );
            }
            const verse = verses.get(bookVerseKey(run.q));
            if (verse === undefined) {
              return null;
            }
            return (
              <QuranText key={runIndex} align="center" selectable variant="quranReading">
                {`${ORNATE_OPEN}${verse}${ORNATE_CLOSE}`}
              </QuranText>
            );
          })}
        </View>
      ))}
    </View>
  );
}
