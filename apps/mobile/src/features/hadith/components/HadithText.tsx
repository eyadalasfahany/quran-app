import { Text } from 'react-native';

import { useTheme } from '@/core/theme';
import { arabicTextDirection, displayText, UiText } from '@/shared/ui';

const PREVIEW_LINES = 3;

// Start-aligned RTL, not justified: iOS justifies Arabic by stretching the letter joins, which this face draws as gaps.
const TEXT_DIRECTION = arabicTextDirection;
// Hadith text is Amiri, the display face, at the token sizes: the reader at readerText (27 over 56), the previews at
// readerPreview (21 over 42) (developer, 24 Dec 2026, ADR 0149). This replaces the IBM Plex choice of 8 Nov 2026.
const QUOTE = '"';

/**
 * Splits text at its straight double quotes; odd parts are the quoted words (the Prophet's speech, ﷺ), marks included.
 * With no quotes or an unbalanced count the text stays one plain part, so a stray mark never colours the rest.
 */
export function quoteParts(text: string): { text: string; quoted: boolean }[] {
  const pieces = text.split(QUOTE);
  if (pieces.length < 3 || pieces.length % 2 === 0) return [{ text, quoted: false }];
  return pieces
    .map((piece, index) => (index % 2 === 1 ? { text: QUOTE + piece + QUOTE, quoted: true } : { text: piece, quoted: false }))
    .filter((part) => part.text !== '');
}

/**
 * The one place hadith text is drawn. The string is rendered as given: nothing is trimmed, normalised or
 * truncated here; quoted words are only coloured gold (as tafsir colours Quran quotes). `chainEnd` splits off the narrator chain, but only for a valid offset inside the text.
 */
export function HadithText({
  text,
  variant,
  numberOfLines,
  chainEnd = null,
  fontScale = 1,
  testID = 'hadith-text',
}: {
  text: string;
  variant: 'reader' | 'preview';
  numberOfLines?: number;
  chainEnd?: number | null;
  /** The reader's text-size setting; the reader's sizes are multiplied by it. */
  fontScale?: number;
  testID?: string;
}) {
  const theme = useTheme();
  const isReader = variant === 'reader';
  const hasChain = chainEnd !== null && Number.isInteger(chainEnd) && chainEnd > 0 && chainEnd < text.length;

  const rest = hasChain ? text.slice(chainEnd) : text;
  const quoted = quoteParts(rest).map((part, index) =>
    part.quoted ? (
      <Text key={`q${index}`} style={{ color: theme.colors.goldInk }} testID={`${testID}-quote`}>
        {part.text}
      </Text>
    ) : (
      part.text
    ),
  );
  const body = hasChain
    ? [
        <Text key="chain" style={{ color: theme.colors.brand }} testID={`${testID}-chain`}>
          {text.slice(0, chainEnd)}
        </Text>,
        ...quoted,
      ]
    : quoted.length === 1 && typeof quoted[0] === 'string'
      ? text
      : quoted;

  if (isReader) {
    return (
      <UiText
        accessibilityLanguage="ar"
        style={[displayText('readerText', fontScale), TEXT_DIRECTION]}
        testID={testID}
        variant="readerText"
      >
        {body}
      </UiText>
    );
  }

  return (
    <UiText
      accessibilityLanguage="ar"
      numberOfLines={numberOfLines ?? PREVIEW_LINES}
      style={[displayText('readerPreview'), TEXT_DIRECTION]}
      testID={testID}
      variant="readerPreview"
    >
      {body}
    </UiText>
  );
}
