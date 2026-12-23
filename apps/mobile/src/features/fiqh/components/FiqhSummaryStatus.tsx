// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import type { FiqhProgressEvent } from '../api/fiqh-api';
import type { FiqhSummaryOutcome } from '../hooks/useFiqhQuestion';

import { FiqhProgressStep } from './FiqhProgressStep';

/**
 * The summary's place while it is not shown (frames FiqhChatStreaming, FiqhChatSummaryDropped), below the sections
 * (ADR 0110). `pending`: the current stage as a step (a pulsing dot and the stage line, as in the progress list), with
 * the pending line under it. `dropped`: the muted note. Any other outcome draws nothing.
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

  // The step is the same look as FiqhProgressList's current step: the row is one text for screen readers, labelled
  // with the stage, and polite, so a stage change is announced. There is no spinner (ADR 0110).
  return (
    <View style={{ gap: theme.space[1] }} testID={testID}>
      <View
        accessibilityLabel={stageText}
        accessibilityLiveRegion="polite"
        accessibilityRole="text"
        accessible
      >
        <FiqhProgressStep current testID={`${testID}-step`} text={stageText} />
      </View>
      <UiText style={{ lineHeight: 19 }} tone="muted" variant="caption" weight={400}>
        {t('fiqh.summaryPending')}
      </UiText>
    </View>
  );
}
