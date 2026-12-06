// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import type { FiqhProgressEvent } from '../api/fiqh-api';
import type { FiqhSummaryOutcome } from '../hooks/useFiqhQuestion';

/**
 * The summary's place while it is not shown (frames FiqhChatStreaming, FiqhChatSummaryDropped). `pending`: a spinner
 * with the current stage in bold and the pending line. `dropped`: the muted note. Any other outcome draws nothing.
 * The stage wording is fixed (never from the model); `judge` has its own line, every other stage reads as summarising.
 */
export function FiqhSummaryStatus({
  outcome,
  stage,
  testID = 'fiqh-summary-status',
}: {
  outcome: FiqhSummaryOutcome;
  stage: FiqhProgressEvent['stage'] | null;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (outcome === 'dropped') {
    return (
      <UiText accessibilityRole="text" style={{ lineHeight: 19 }} testID={testID} tone="muted" variant="caption" weight={400}>
        {t('fiqh.summaryDropped')}
      </UiText>
    );
  }

  if (outcome !== 'pending') {
    return null;
  }

  const stageText = t(stage === 'judge' ? 'fiqh.progress.judge' : 'fiqh.progress.summarize');

  return (
    <View style={{ gap: theme.space[2] }} testID={testID}>
      <View
        accessibilityLabel={stageText}
        accessibilityRole="progressbar"
        accessible
        style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }}
      >
        <ActivityIndicator color={theme.colors.brand} size="small" />
        <UiText style={{ flex: 1, lineHeight: 22 }} variant="subhead" weight={600}>
          {stageText}
        </UiText>
      </View>
      <UiText style={{ lineHeight: 19 }} tone="muted" variant="caption" weight={400}>
        {t('fiqh.summaryPending')}
      </UiText>
    </View>
  );
}
