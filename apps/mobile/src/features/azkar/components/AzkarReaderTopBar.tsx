import { useTranslation } from 'react-i18next';

import { SceneHeader } from '@/shared/ui';

/** The Azkar and Duas readers' header: the shared scene header with close, the centred title, «٥ من ٢٤» and the bar. */
export function AzkarReaderTopBar({
  title,
  progressText,
  fraction,
  onClose,
  testID = 'azkar-reader-top-bar',
}: {
  title: string;
  progressText: string;
  fraction: number;
  onClose: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();

  return (
    <SceneHeader
      centered
      leading="close"
      leadingLabel={t('azkar.reader.close')}
      leadingTestID="azkar-reader-close"
      onLeading={onClose}
      progress={fraction}
      subtitle={progressText}
      testID={testID}
      title={title}
    />
  );
}
