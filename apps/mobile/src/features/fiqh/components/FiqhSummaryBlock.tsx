// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { arabicTextDirection, UiText, useContrastColors } from '@/shared/ui';

import type { FiqhSummary } from '../api/fiqh-api';

/**
 * The automatic summary (ADR 0106): each sentence followed by the numbers of the quotes it cites. The label says it is
 * machine-written. Shown only when the server kept it (summary is not null); a dropped summary is never shown here.
 */
export function FiqhSummaryBlock({ summary, testID = 'fiqh-summary' }: { summary: FiqhSummary | null; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const locale = useLocale();

  if (summary === null) {
    return null;
  }

  return (
    <View
      accessibilityRole="summary"
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.line,
        borderRadius: theme.radius.xl,
        borderWidth: theme.stroke.hairline,
        gap: theme.space[3],
        padding: theme.space[4],
      }}
      testID={testID}
    >
      <UiText style={arabicTextDirection} tone="goldInk" variant="subhead" weight={600}>
        {t('fiqh.summaryLabel')}
      </UiText>
      {summary.sentences.map((sentence, index) => (
        <UiText key={`${index}`} style={[arabicTextDirection, { lineHeight: 26 }]} variant="body">
          {sentence.text}{' '}
          <UiText tone="brand" variant="body" weight={600}>
            {sentence.cites.map((cite) => `[${formatNumber(cite, locale)}]`).join(' ')}
          </UiText>
        </UiText>
      ))}
    </View>
  );
}
