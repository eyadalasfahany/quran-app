// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import type { FiqhProgressEvent } from '../api/fiqh-api';

import { FiqhProgressStep } from './FiqhProgressStep';

/**
 * The stages so far, in order, as fixed wording (frames FiqhProgress). The last stage is the current one. Before the
 * first stage arrives (the run is queued) a spinner stands in. The wording never comes from the model (ADR 0106).
 */
export function FiqhProgressList({ events, testID = 'fiqh-progress' }: { events: FiqhProgressEvent[]; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (events.length === 0) {
    return (
      <View accessibilityLabel={t('fiqh.searching')} accessibilityRole="progressbar" style={{ alignItems: 'center', padding: theme.space[4] }} testID={testID}>
        <ActivityIndicator color={theme.colors.brand} />
      </View>
    );
  }

  return (
    <View accessibilityRole="list" style={{ gap: theme.space[3] }} testID={testID}>
      {events.map((event, index) => (
        <FiqhProgressStep
          current={index === events.length - 1}
          key={`${index}-${event.stage}`}
          testID={`${testID}-step-${index}`}
          text={t(`fiqh.progress.${event.stage}`, { books: event.branch === null ? '' : t(`fiqh.books.${event.branch}`) })}
        />
      ))}
      <UiText style={{ lineHeight: 20, marginTop: theme.space[2] }} tone="muted" variant="caption">
        {t('fiqh.progressNote')}
      </UiText>
    </View>
  );
}
