import { Platform, Text } from 'react-native';

import { useTheme } from '@/core/theme';
import { quranGlyphRuns, quranGlyphs } from '@/shared/ui/quran-glyphs';
import { useContrastColors } from '@/shared/ui';

import { splitRecitedText, type TextPiece } from '../recited-text';
import { splitByRuns, type TajweedRun } from '../tajweed/tajweed-runs';

// The offset of each piece in the ayah text: the pieces join back to it exactly.
function pieceOffsets(pieces: readonly TextPiece[]): number[] {
  const offsets: number[] = [];
  let offset = 0;
  for (const piece of pieces) {
    offsets.push(offset);
    offset += piece.text.length;
  }
  return offsets;
}

/**
 * An ayah's text as spans, with the recited word marked. Every byte of `text` is drawn, spaces included;
 * the caller's Quran text style applies. The pieces are split from the stored `text`, and each is drawn from the glyph
 * map of the whole ayah (quranGlyphs, ADR 0142), at the same offset, so the drawn text keeps the stored length.
 * Used inside a QuranText (Reading, Focus) or an ayah span (Mushaf).
 *
 * `tajweed` (ADR 0121) colours the rule runs of the ayah in the pieces that are not recited; the recited word keeps its
 * own ink. Offsets are counted from the start of `text`, so the runs line up with the stored ayah text.
 *
 * `marking` 'span' (the default, Mushaf) puts the brand wash behind the recited span. 'color' (Reading and Focus,
 * ADR 0039) leaves the background to the pill drawn behind the text, and turns the word's ink to `onBrandSurface`
 * only while `colored` is true.
 */
export function RecitedWords({
  text,
  activeWord,
  testID,
  marking = 'span',
  colored = true,
  tajweed = null,
}: {
  text: string;
  activeWord: number;
  testID?: string;
  marking?: 'span' | 'color';
  colored?: boolean;
  tajweed?: TajweedRun[] | null;
}) {
  const colors = useContrastColors();
  const theme = useTheme();
  const pieces = splitRecitedText(text, activeWord);
  const offsets = pieceOffsets(pieces);
  // The drawn ayah: the same length as the stored text, so every offset below points at the same letter.
  const drawn = quranGlyphs(text);
  const drawnAt = (index: number, piece: TextPiece) => {
    const start = offsets[index] ?? 0;
    return drawn.slice(start, start + piece.text.length);
  };
  // Android shapes each nested Text span on its own (React Native gives every span its own font span), so a colour
  // change inside a word breaks the letters' joins and detaches the marks. Coloured ayahs in Reading and Focus are drawn by
  // SkiaQuranText on both platforms (Part C of the tajweed plan). This plain path stays for Android in two cases: the
  // Mushaf text fallback (Hafs page spans), and a Reading or Focus ayah while the Quran font has not loaded yet.
  // The Mushaf's colours are drawn over the page and are not affected.
  const runs = Platform.OS === 'android' || tajweed === null ? null : quranGlyphRuns(text, tajweed);

  const recitedStyle =
    marking === 'span'
      ? { backgroundColor: colors.brandSurface, color: colors.onBrandSurface }
      : colored
        ? { color: colors.onBrandSurface }
        : undefined;

  return (
    <>
      {pieces.map((piece, index) => {
        if (piece.recited) {
          return (
            <Text key={index} style={recitedStyle} testID={testID ? `${testID}-word` : undefined}>
              {drawnAt(index, piece)}
            </Text>
          );
        }
        if (runs === null || runs.length === 0) {
          return <Text key={index}>{drawnAt(index, piece)}</Text>;
        }
        return splitByRuns(drawnAt(index, piece), offsets[index] ?? 0, runs).map((part, partIndex) =>
          part.colour === null ? (
            <Text key={`${index}-${partIndex}`}>{part.text}</Text>
          ) : (
            <Text key={`${index}-${partIndex}`} style={{ color: theme.tajweed[part.colour] }}>
              {part.text}
            </Text>
          ),
        );
      })}
    </>
  );
}
