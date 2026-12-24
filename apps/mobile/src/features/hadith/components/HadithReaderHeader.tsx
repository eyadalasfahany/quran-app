import { useTranslation } from 'react-i18next';

import { SceneHeader, TextSizeButton } from '@/shared/ui';

import { HadithToolbar } from './HadithToolbar';

/**
 * The reader's header over the scene band (ADR 0149): back, the collection over the book, and at the end «Aa», save and
 * share, in that order. The copy action sits on the reader card.
 */
export function HadithReaderHeader({
  collectionTitle,
  bookTitle,
  saved,
  textSizeOpen,
  onBack,
  onToggleSave,
  onTextSize,
  onShare,
  shareable = true,
  testID = 'hadith-reader-header',
}: {
  collectionTitle: string;
  bookTitle: string;
  saved: boolean;
  textSizeOpen: boolean;
  onBack: () => void;
  onToggleSave: () => void;
  onTextSize: () => void;
  onShare: () => void;
  shareable?: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();

  return (
    <SceneHeader
      leadingLabel={t('hadith.back')}
      onLeading={onBack}
      subtitle={bookTitle}
      testID={testID}
      title={collectionTitle}
      trailing={
        <>
          <TextSizeButton onPress={onTextSize} open={textSizeOpen} testID={`${testID}-text-size`} />
          <HadithToolbar onShare={onShare} onToggleSave={onToggleSave} saved={saved} shareable={shareable} testID={`${testID}-toolbar`} />
        </>
      }
    />
  );
}
