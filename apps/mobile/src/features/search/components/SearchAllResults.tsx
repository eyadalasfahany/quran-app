import type { Href } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { memo, useCallback } from 'react';
import { View } from 'react-native';

import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { useTheme } from '@/core/theme';

import type { SearchAllGroup as Group } from '../all/searchAll';
import type { SearchScope } from '../searchScope';

import { SearchAllGroup } from './SearchAllGroup';

/**
 * The sections of «الكل», in their order, as one list (ADR 0159 §5). Memoised: the parent re-renders on every keystroke, but
 * the list only changes when its groups do.
 */
export const SearchAllResults = memo(function SearchAllResults({
  groups,
  onOpen,
  onShowAll,
  testID = 'search-all-results',
}: {
  groups: readonly Group[];
  onOpen: (href: Href) => void;
  onShowAll: (scope: SearchScope) => void;
  testID?: string;
}) {
  const theme = useTheme();
  const insets = useScreenInsets();
  const renderItem = useCallback(
    ({ item }: { item: Group }) => <SearchAllGroup group={item} onOpen={onOpen} onShowAll={onShowAll} />,
    [onOpen, onShowAll],
  );

  return (
    <View style={{ flex: 1, paddingTop: theme.space[2] }}>
      <FlashList
        contentContainerStyle={{ paddingBottom: insets.bottom + theme.space[6], paddingTop: theme.space[2] }}
        data={groups}
        ItemSeparatorComponent={() => <View style={{ height: theme.space[5] }} />}
        keyExtractor={(item: Group) => item.id}
        renderItem={renderItem}
        scrollsToTop={false}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        testID={testID}
      />
    </View>
  );
});
