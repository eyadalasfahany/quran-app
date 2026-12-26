import { Fragment } from 'react';
import { useTheme } from '@/core/theme';
import { arabicTextDirection, UiText } from '@/shared/ui';
import { View } from 'react-native';

import type { SourcePassage } from '../data/sourceTexts';

/**
 * The passages of one quoted source, in order (ADR 0126, ADR 0157). A passage that follows text the page left out
 * (`gap`) comes after a centred ellipsis, which screen readers skip. Each passage is Arabic, right to left.
 */
export function WorshipPassages({
  passages,
  testID = 'worship-passages',
}: {
  passages: readonly SourcePassage[];
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <View style={{ gap: theme.space[3] }} testID={testID}>
      {passages.map((passage, i) => (
        <Fragment key={`${testID}-${i}`}>
          {passage.gap ? (
            <UiText
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{ textAlign: 'center' }}
              testID={`${testID}-gap-${i}`}
              tone="muted"
              variant="body"
            >
              …
            </UiText>
          ) : null}
          <UiText style={{ ...arabicTextDirection, lineHeight: 28 }} testID={`${testID}-${i}`} variant="body">
            {passage.arabic}
          </UiText>
        </Fragment>
      ))}
    </View>
  );
}
