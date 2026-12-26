import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { useTheme } from '@/core/theme';
import { Chip } from '@/shared/ui';
import { useStartAlignedScroll } from '@/shared/ui/useStartAlignedScroll';

import type { SearchScope } from '../searchScope';

/**
 * The search scope chips: one horizontal row that scrolls, never wraps (ADR 0159 §1). Only the scopes given are shown, in the
 * order given («الكل» first). Radio options, like BookmarkKindTabs.
 */
export function SearchScopeChips({
  value,
  onChange,
  scopes,
  testID = 'search-scope',
}: {
  value: SearchScope;
  onChange: (scope: SearchScope) => void;
  scopes: readonly SearchScope[];
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const start = useStartAlignedScroll();

  return (
    <ScrollView
      {...start}
      accessibilityLabel={t('search.scope.label')}
      accessibilityRole="radiogroup"
      contentContainerStyle={{ flexDirection: 'row', gap: theme.space[2], paddingHorizontal: theme.space[4] }}
      horizontal
      keyboardShouldPersistTaps="handled"
      scrollsToTop={false}
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      style={{ flexGrow: 0, marginHorizontal: -theme.space[4] }}
      testID={testID}
    >
      {scopes.map((scope) => (
        <Chip
          key={scope}
          label={t(`search.scope.${scope}`)}
          onPress={() => onChange(scope)}
          role="radio"
          selected={value === scope}
          testID={`${testID}-${scope}`}
        />
      ))}
    </ScrollView>
  );
}
