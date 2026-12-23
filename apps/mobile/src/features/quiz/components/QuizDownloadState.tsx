import { useTranslation } from 'react-i18next';

import type { QuizDownload } from '../data/hooks/useQuizDownload';
import { EmptyState } from '@/shared/ui/EmptyState';

const ICON = { ios: 'icloud.slash', android: 'cloud_off' } as const;

/**
 * The quiz home while the pack is not on the phone (frame QuizUnavailable): a download in progress says so with no button;
 * offline or a failed download offers «إعادة المحاولة».
 */
export function QuizDownloadState({ download, testID }: { download: QuizDownload; testID?: string }) {
  const { t } = useTranslation();

  if (download.status === 'downloading') {
    return (
      <EmptyState
        body={t('quiz.unavailable.downloadingBody')}
        icon={ICON}
        testID={testID}
        title={t('quiz.unavailable.downloadingTitle')}
      />
    );
  }

  return (
    <EmptyState
      action={{ label: t('quiz.unavailable.retry'), onPress: download.retry }}
      body={download.status === 'failed' ? t('quiz.unavailable.failedBody') : t('quiz.unavailable.body')}
      icon={ICON}
      testID={testID}
      title={t('quiz.unavailable.title')}
    />
  );
}
