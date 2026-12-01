import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { ContentColumn } from '@/core/layout';
import { useTheme } from '@/core/theme';
import { Screen } from '@/shared/ui';
import { AzkarReaderTopBar } from '@/features/azkar/components/AzkarReaderTopBar';

import { categoryPager } from '../data/category-pager';
import { duaCategoryHeading } from '../data/home-tiles';
import { useDuaCategories, useDuaCategoryItems, useDuaTopics, useSunnahHisnChapters } from '../data/hooks';
import { duasHref, goBackOr } from '../routes';
import { DuaHadithDetailScreen } from './DuaHadithDetailScreen';
import { DuaHisnDetailScreen } from './DuaHisnDetailScreen';
import { DuaQuranDetailScreen } from './DuaQuranDetailScreen';
import { DuaSourcedDetailScreen } from './DuaSourcedDetailScreen';

/**
 * One dua opened from a Duas category (`app/duas/category/[id]/[index]`). It resolves the category's item at `index` and
 * shows the detail for its kind, paged within the category, so «n من N» counts the category's own items (ADR 0091 §3).
 * An index with no item shows the empty reader shell.
 */
export function DuaCategoryItemScreen({
  categoryId,
  index,
  testID = 'screen-dua-category-item',
}: {
  categoryId: string;
  index: number;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const categories = useDuaCategories();
  const topics = useDuaTopics();
  const chapters = useSunnahHisnChapters();
  const items = useDuaCategoryItems(categoryId);
  const item = index >= 0 ? items[index] : undefined;
  const title = duaCategoryHeading(categoryId, categories, topics, t, locale, chapters)?.title ?? t('duas.home.title');

  if (item === undefined || item.kind === 'hadith-entry' || item.kind === 'hadith-chapter') {
    return (
      <Screen testID={testID}>
        <ContentColumn gutter={theme.size.gutterHome}>
          <View style={{ flex: 1 }}>
            <AzkarReaderTopBar fraction={0} onClose={() => goBackOr(duasHref.home)} progressText="" title={title} />
          </View>
        </ContentColumn>
      </Screen>
    );
  }

  const pager = categoryPager(categoryId, items.length, index);

  switch (item.kind) {
    case 'hadith':
      return <DuaHadithDetailScreen duaKey={item.duaKey} pager={pager} title={title} />;
    case 'quran':
      // A Quran span a Masnun or Hisn group holds is a sourced dua (ADR 0105 addendum); a Quranic dua is not.
      return item.duaKey.startsWith('quran:') ? (
        <DuaQuranDetailScreen duaKey={item.duaKey} pager={pager} title={title} />
      ) : (
        <DuaSourcedDetailScreen duaKey={item.duaKey} pager={pager} title={title} />
      );
    case 'sourced':
      return <DuaSourcedDetailScreen duaKey={item.duaKey} pager={pager} title={title} />;
    case 'hisn':
      return <DuaHisnDetailScreen entryKey={item.entryKey} pager={pager} title={title} />;
  }
}
