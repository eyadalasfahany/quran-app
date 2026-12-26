import { Text } from 'react-native';

import { useTheme } from '@/core/theme';
import { uiFontFamilies } from '@/core/theme/fonts';
import { arabicTextDirection, UiText } from '@/shared/ui';

import type { WordSnippet } from '../all/snippet';

/**
 * A search result's text with its match in brand, 600 (ADR 0159 §6). The text is drawn as written; only the match gets
 * the emphasis. `arabic` marks Arabic source text, which keeps its direction (never for a localised string).
 */
export function SearchAllHighlight({
  snippet,
  arabic,
  numberOfLines = 2,
  testID,
}: {
  snippet: WordSnippet;
  arabic: boolean;
  numberOfLines?: number;
  testID?: string;
}) {
  const theme = useTheme();
  const { text, highlight } = snippet;
  const before = highlight === null ? text : text.slice(0, highlight.start);
  const match = highlight === null ? '' : text.slice(highlight.start, highlight.end);
  const after = highlight === null ? '' : text.slice(highlight.end);

  return (
    <UiText
      numberOfLines={numberOfLines}
      style={arabic ? arabicTextDirection : undefined}
      testID={testID}
      variant="subhead"
    >
      {before}
      {match.length > 0 ? (
        <Text style={{ color: theme.colors.brand, fontFamily: uiFontFamilies[600] }}>{match}</Text>
      ) : null}
      {after}
    </UiText>
  );
}
