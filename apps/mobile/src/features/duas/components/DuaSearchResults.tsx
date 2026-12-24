import type { Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { SearchCategoryRow, SearchResultRow } from '@/shared/ui';
import { AzkarSectionTitle } from '@/features/azkar/components/AzkarSectionTitle';

import { categoryCountText } from '../data/category-labels';
import { duaHitView } from '../data/search-hit';
import type { DuaSearchCategory, DuaSearchHit } from '../data/search';

/**
 * The Duas results of the app-wide search (screens/, #SearchDuas): the «التصنيفات» block (the matching categories, each
 * with its count), then the «الأدعية» block (the matching duas, each with its category as a caption). Matches are highlighted,
 * never rewritten. A Quranic dua shows its reference, never its verse text. The caller decides when to mount it.
 */
export function DuaSearchResults({
  categories,
  duas,
  captions,
  quranReference,
  onOpenCategory,
  onOpenHit,
  testID = 'search-duas-results',
}: {
  categories: readonly DuaSearchCategory[];
  duas: readonly DuaSearchHit[];
  /** The category name by route id (`useDuaCaptions`). A dua whose category is not here shows no caption. */
  captions: ReadonlyMap<string, string>;
  quranReference: (ref: { surah: number; verseFrom: number; verseTo: number }) => string | null;
  onOpenCategory: (categoryId: string) => void;
  onOpenHit: (href: Href) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const quranName = t('duas.categories.quran');

  return (
    <ScrollView
      contentContainerStyle={{ gap: theme.space[5], paddingBottom: theme.space[8] }}
      keyboardShouldPersistTaps="handled"
      scrollsToTop={false}
      showsVerticalScrollIndicator={false}
      style={{ flex: 1 }}
      testID={testID}
    >
      {categories.length > 0 ? (
        <View style={{ gap: theme.space[3] }}>
          <AzkarSectionTitle testID={`${testID}-categories`} title={t('duas.search.categoriesHeading')} />
          {categories.map((match) => (
            <SearchCategoryRow
              countText={categoryCountText(match.category.count, locale, t)}
              highlight={match.highlight}
              key={match.category.id}
              onPress={() => onOpenCategory(match.category.id)}
              testID={`${testID}-category-${match.category.id}`}
              title={match.label}
            />
          ))}
        </View>
      ) : null}
      {duas.length > 0 ? (
        <View style={{ gap: theme.space[3] }}>
          <AzkarSectionTitle testID={`${testID}-duas`} title={t('duas.search.duasHeading')} />
          {duas.map((hit, index) => {
            const view = duaHitView(hit, quranReference, quranName);
            return (
              <SearchResultRow
                caption={view.categoryId === null ? null : (captions.get(view.categoryId) ?? null)}
                highlight={view.highlight}
                key={hit.key}
                number={index + 1}
                onPress={() => onOpenHit(view.href)}
                preview={view.preview}
                testID={`${testID}-result-${index + 1}`}
              />
            );
          })}
        </View>
      ) : null}
    </ScrollView>
  );
}
