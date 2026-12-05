// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { arabicTextDirection, UiText, useContrastColors } from '@/shared/ui';

const MEDALLION = 28;

/**
 * One quote in a section: its number (the one the summary cites), the quote exactly as received, and its citation.
 * The quote is never trimmed, truncated or given an ellipsis: no numberOfLines is set (ADR 0106, the spike's rule).
 */
export function FiqhQuoteItem({
  number,
  quote,
  citation,
  testID = 'fiqh-quote',
}: {
  number: number;
  quote: string;
  citation: string;
  testID?: string;
}) {
  const theme = useTheme();
  const colors = useContrastColors();
  const locale = useLocale();
  const label = formatNumber(number, locale);

  return (
    <View
      accessibilityLabel={`${label}. ${quote}. ${citation}`}
      accessibilityRole="text"
      style={{ gap: theme.space[2] }}
      testID={testID}
    >
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            alignItems: 'center',
            borderColor: theme.colors.gold,
            borderRadius: MEDALLION / 2,
            borderWidth: theme.stroke.hairline,
            height: MEDALLION,
            justifyContent: 'center',
            width: MEDALLION,
          }}
        >
          <UiText tone="goldInk" variant="caption" weight={600}>
            {label}
          </UiText>
        </View>
        <View style={{ flex: 1 }}>
          <UiText style={[arabicTextDirection, { lineHeight: 28 }]} variant="body">
            {quote}
          </UiText>
        </View>
      </View>
      <UiText style={{ marginStart: MEDALLION + theme.space[3], color: colors.inkMuted }} tone="muted" variant="caption">
        {citation}
      </UiText>
    </View>
  );
}
