import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { ArchPanel } from '@/shared/ui';

import type { AzkarArchState } from '../data/arch-state';

/**
 * The Azkar index arch (ADR 0149 §2): «متابعة» for the scope in progress, «ابدأ» for this time of day's session, and a
 * check with no button once that session is done. The action's spoken label names the session and its progress.
 */
export function AzkarArchPanel({
  state,
  onPress,
  testID = 'azkar-continue-card',
}: {
  state: AzkarArchState;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const progressText = t('azkar.reader.progress', {
    current: formatNumber(state.completed, locale),
    total: formatNumber(state.total, locale),
  });

  if (state.state === 'done') {
    return (
      <ArchPanel
        done
        eyebrow={t('azkar.browse.doneEyebrow')}
        notes={[progressText]}
        testID={testID}
        title={state.title}
        titleSize={38}
      />
    );
  }

  const isContinue = state.state === 'continue';
  const actionLabel = isContinue ? t('azkar.browse.resume') : t('azkar.browse.start');

  return (
    <ArchPanel
      action={{
        accessibilityLabel: t('common.a11yTriple', { label: actionLabel, title: state.title, detail: progressText }),
        label: actionLabel,
        onPress,
      }}
      eyebrow={isContinue ? t('azkar.browse.continueEyebrow') : t('azkar.browse.startEyebrow')}
      notes={[isContinue ? progressText : t('azkar.browse.topicCount', { count: state.total, number: formatNumber(state.total, locale) })]}
      progress={isContinue ? (state.total === 0 ? 0 : state.completed / state.total) : undefined}
      testID={testID}
      title={state.title}
      titleSize={38}
    />
  );
}
