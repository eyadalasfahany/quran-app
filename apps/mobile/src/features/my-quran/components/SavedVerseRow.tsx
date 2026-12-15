import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, V2Card } from '@/shared/ui';

// One saved item (bookmark, highlight, note): a leading glyph, the «سورة · الآية» title over a meta
// line, and a trailing affordance. Tapping the row opens the reader at that ayah. The row is a v2 card (ADR 0116).
export function SavedVerseRow({
  title,
  subtitle,
  subtitleLines = 1,
  footnote,
  leading,
  trailing,
  onPress,
  testID,
}: {
  title: string;
  subtitle?: string;
  /** The note preview allows two lines; every other meta line is one. */
  subtitleLines?: number;
  /** A muted caption under the meta line — the note's updated date (step brief). */
  footnote?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress: () => void;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <V2Card
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      onPress={onPress}
      style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }}
      testID={testID}
    >
      {leading}
      <View style={{ flex: 1, gap: 2 }}>
        <UiText variant="headline">{title}</UiText>
        {subtitle ? (
          <UiText numberOfLines={subtitleLines} tone="muted" variant="label" weight={400}>
            {subtitle}
          </UiText>
        ) : null}
        {footnote ? (
          <UiText numberOfLines={1} tone="muted" variant="caption">
            {footnote}
          </UiText>
        ) : null}
      </View>
      {trailing}
    </V2Card>
  );
}
