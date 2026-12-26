import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { V2Card } from '@/shared/ui';

import type { SourcePage, SourcePassage } from '../data/sourceTexts';
import { WorshipPassages } from './WorshipPassages';
import { WorshipSourceNote } from './WorshipSourceNote';

/**
 * Passages quoted from a page on Ibn Baz's official site, binbaz.org.sa (ADR 0126): the Arabic on a card with a brand
 * bar at the start edge, then the page's title. In the English interface a note says the Arabic is the source's own
 * text.
 */
export function WorshipSourceQuote({
  passages,
  source,
  testID = 'worship-source-quote',
}: {
  passages: readonly SourcePassage[];
  source: SourcePage;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <V2Card style={{ gap: 10, paddingHorizontal: 18, paddingVertical: 16 }} testID={testID}>
      <View
        style={{ backgroundColor: theme.colors.brandSurface, bottom: 14, start: 0, position: 'absolute', top: 14, width: 3 }}
        testID={`${testID}-bar`}
      />
      <WorshipPassages passages={passages} testID={`${testID}-arabic`} />
      <WorshipSourceNote source={source} />
    </V2Card>
  );
}
