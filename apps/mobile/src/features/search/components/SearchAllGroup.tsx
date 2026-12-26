import type { Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, V2ListGroup } from '@/shared/ui';

import type { SearchScope } from '../searchScope';
import type { SearchAllGroup as Group, SearchAllGroupId } from '../all/searchAll';

import { SearchAllHitRow } from './SearchAllHitRow';

/** The scope a section's «عرض الكل» opens. Places, pages, names and Seerah have no chip of their own. */
const SCOPE_OF: Partial<Record<SearchAllGroupId, SearchScope>> = {
  quran: 'quran',
  hadith: 'hadith',
  guides: 'guides',
  azkar: 'azkar',
  duas: 'duas',
};

/**
 * One section of «الكل» (ADR 0159 §6): its heading, «عرض الكل» when it has more and its own chip, then its rows. Text and verse rows
 * share one card, as in the frame; surah and place results keep the cards they have. Composition only.
 */
export function SearchAllGroup({
  group,
  onOpen,
  onShowAll,
}: {
  group: Group;
  onOpen: (href: Href) => void;
  onShowAll: (scope: SearchScope) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const title = t(`search.all.groups.${group.id}`);
  const scope = SCOPE_OF[group.id];
  const showAll = group.more && scope !== undefined;
  const listRows = group.hits.every((hit) => hit.kind === 'text' || hit.kind === 'verse');

  return (
    <View style={{ gap: theme.space[2] }} testID={`search-all-group-${group.id}`}>
      <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: theme.space[1] }}>
        <UiText accessibilityRole="header" tone="goldInk" variant="caption" weight={600}>
          {title}
        </UiText>
        {showAll ? (
          <Pressable
            accessibilityLabel={t('search.all.showAllLabel', { section: title })}
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => onShowAll(scope)}
            style={{ justifyContent: 'center', marginVertical: -theme.space[2], minHeight: 44, minWidth: 44, alignItems: 'flex-end' }}
            testID={`search-all-show-${group.id}`}
          >
            <UiText tone="brand" variant="caption" weight={600}>
              {t('search.all.showAll')}
            </UiText>
          </Pressable>
        ) : null}
      </View>
      {listRows ? (
        <V2ListGroup dividers="full" testID={`search-all-rows-${group.id}`}>
          {group.hits.map((hit) => (
            <SearchAllHitRow hit={hit} key={hit.key} onOpen={onOpen} />
          ))}
        </V2ListGroup>
      ) : (
        <View style={{ gap: theme.space[3] }}>
          {group.hits.map((hit) => (
            <SearchAllHitRow hit={hit} key={hit.key} onOpen={onOpen} />
          ))}
        </View>
      )}
    </View>
  );
}
