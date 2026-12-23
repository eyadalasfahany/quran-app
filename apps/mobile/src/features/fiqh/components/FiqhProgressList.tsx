// Production fiqh tab (ADR 0107), frame FiqhProgress in screens/frames/fiqh.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import type { FiqhProgressEvent } from '../api/fiqh-api';

import { FiqhProgressStep } from './FiqhProgressStep';

/**
 * One step at a time (developer, 6 Dec 2026): only the current stage is shown, and each new stage replaces the last.
 * Before the service's first stage arrives (the question is queued or the library search is running) the app shows
 * its own first step, «fiqh.progress.start», instead of a spinner. The wording never comes from the model (ADR 0106).
 */
export function FiqhProgressList({ events, testID = 'fiqh-progress' }: { events: FiqhProgressEvent[]; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const last = events[events.length - 1];
  // The shared library search (retrieve with no branch) reads the app's own first step, not «Searching …» with no name.
  const text = !last
    ? t('fiqh.progress.start')
    : last.stage === 'retrieve' && last.branch === null
      ? t('fiqh.progress.start')
      : t(`fiqh.progress.${last.stage}`, { books: last.branch === null ? '' : t(`fiqh.books.${last.branch}`) });

  return (
    <View accessibilityLiveRegion="polite" style={{ gap: theme.space[3] }} testID={testID}>
      <FiqhProgressStep current key={last ? `${events.length}-${last.stage}` : 'start'} testID={`${testID}-step`} text={text} />
    </View>
  );
}
