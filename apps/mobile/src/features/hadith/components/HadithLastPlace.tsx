import { useTranslation } from 'react-i18next';

import { useLocale } from '@/core/i18n/useLocale';
import { ArchPanel, CollectionCover } from '@/shared/ui';

import { formatHadithNumber } from '../format';
import { hadithNumberText } from '../number-text';
import type { HadithCollection } from '../types';
import { collectionTitle, coverTitle } from '../titles';

const TITLE_SIZE = 22;

/**
 * «توقفت عند» in the index arch (frame HadithHomeV2): the cover of the collection last read, its title, the hadith
 * number (the display value, never the stored key) and «أكمل القراءة».
 */
export function HadithLastPlace({
  collection,
  hadithNumber,
  onContinue,
  testID = 'hadith-last-place',
}: {
  collection: HadithCollection;
  /** The stored hadith number of the place. */
  hadithNumber: string;
  onContinue: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const number = formatHadithNumber(hadithNumberText({ hadithNumber }), locale);

  return (
    <ArchPanel
      action={{ label: t('hadith.list.continue'), onPress: onContinue }}
      cover={<CollectionCover size="header" slug={collection.slug} testID={`${testID}-cover`} title={coverTitle(collection, locale)} />}
      eyebrow={t('hadith.list.stoppedAt')}
      notes={[t('hadith.list.hadithNumber', { number })]}
      testID={testID}
      title={collectionTitle(collection, locale, t)}
      titleSize={TITLE_SIZE}
    />
  );
}
