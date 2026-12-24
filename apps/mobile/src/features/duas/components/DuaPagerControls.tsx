import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ReaderPager } from '@/shared/ui';

import type { DuaPager } from '../data/category-pager';

/**
 * The previous and next controls of a dua reader (frames «DuaDetailV2» and «DuaQuranDetailV2»): the shared pager with a
 * previous icon and the «التالي» pill. There is no position here, because the page's header says it. They move within the
 * pager's own list (a category, or the whole list for a legacy route), replacing the current route so Back returns to the list.
 */
export function DuaPagerControls({ pager, testID = 'dua-pager-controls' }: { pager: DuaPager; testID?: string }) {
  const { t } = useTranslation();

  return (
    <ReaderPager
      hasNext={pager.nextHref !== null}
      hasPrevious={pager.previousHref !== null}
      nextLabel={t('azkar.reader.next')}
      onNext={() => {
        if (pager.nextHref !== null) {
          router.replace(pager.nextHref);
        }
      }}
      onPrevious={() => {
        if (pager.previousHref !== null) {
          router.replace(pager.previousHref);
        }
      }}
      previousLabel={t('azkar.reader.previous')}
      testID={testID}
    />
  );
}
