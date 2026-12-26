import { FlashList } from '@shopify/flash-list';
import { router, type Href } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { useTheme } from '@/core/theme';
import { spokenComma, V2ListGroup } from '@/shared/ui';

import { useGuideSearch } from '../all/useGuideSearch';
import type { GuideSearchHit } from '../all/guideSearch';

import { SearchAllHighlight } from './SearchAllHighlight';
import { SearchAllRow } from './SearchAllRow';
import { SearchMessage } from './SearchMessage';

/**
 * The «الحج والعمرة» scope (ADR 0159 §1): the guides and booklets that match, up to 50, as one list of rows. A title match
 * shows the title; a text match shows its window. Composition only.
 */
export function SearchGuidesResults({
  query,
  noResults,
  onOpen,
}: {
  query: string;
  noResults: string;
  onOpen: () => void;
}) {
  const theme = useTheme();
  const locale = useLocale();
  const insets = useScreenInsets();
  const { hits, ready } = useGuideSearch(query, query.trim().length > 0);
  const open = useCallback(
    (href: Href) => {
      onOpen();
      router.push(href);
    },
    [onOpen],
  );

  if (query.trim().length === 0) {
    return null;
  }
  if (ready && hits.length === 0) {
    return <SearchMessage message={noResults} testID="search-guides-no-results" />;
  }

  return (
    <View style={{ flex: 1, paddingTop: theme.space[2] }}>
      <FlashList
        contentContainerStyle={{ paddingBottom: insets.bottom + theme.space[6], paddingTop: theme.space[2] }}
        data={hits}
        ItemSeparatorComponent={() => <View style={{ height: theme.space[3] }} />}
        keyExtractor={(hit: GuideSearchHit, index) => `${hit.href}-${index}`}
        renderItem={({ item }: { item: GuideSearchHit }) => (
          <V2ListGroup>
          <SearchAllRow
            accessibilityLabel={[item.subtitle, item.snippet.text].join(spokenComma(locale))}
            caption={item.inTitle ? item.subtitle : `${item.subtitle} · ${item.title}`}
            onPress={() => open(item.href as Href)}
          >
            <SearchAllHighlight arabic={!item.inTitle} numberOfLines={2} snippet={item.snippet} />
          </SearchAllRow>
          </V2ListGroup>
        )}
        scrollsToTop={false}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        testID="search-guides-results"
      />
    </View>
  );
}

