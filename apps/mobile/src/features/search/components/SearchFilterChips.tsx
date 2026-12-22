import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { useTheme } from '@/core/theme';
import { Chip } from '@/shared/ui';

import { SEARCH_FILTERS, type SearchFilter } from '../searchFilter';

/** The result grouping chips (الكل, السورة, الجزء, الحزب, الربع, الآية) for a Quran number or word search. */
export function SearchFilterChips({
  value,
  onChange,
  testID = 'search-filter',
}: {
  value: SearchFilter;
  onChange: (filter: SearchFilter) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <ScrollView
      accessibilityLabel={t('search.filter.label')}
      contentContainerStyle={{ flexDirection: 'row', gap: theme.space[1] }}
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      testID={testID}
    >
      {SEARCH_FILTERS.map((filter) => (
        <Chip
          key={filter}
          label={t(`search.filter.${filter}`)}
          onPress={() => onChange(filter)}
          role="radio"
          selected={value === filter}
          testID={`${testID}-${filter}`}
        />
      ))}
    </ScrollView>
  );
}
