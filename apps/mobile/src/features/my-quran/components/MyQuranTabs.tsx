import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';

import { Chip } from '@/shared/ui/Chip';
import { useStartAlignedScroll } from '@/shared/ui/useStartAlignedScroll';

export type MyQuranTab = 'dashboard' | 'bookmarks' | 'highlights' | 'notes' | 'khatma';

const TABS: readonly MyQuranTab[] = ['dashboard', 'bookmarks', 'highlights', 'notes', 'khatma'];

/**
 * The «مصحفي» section chips (the frame's tab row): «لوحتي» first, then the bookmarks, highlights, notes and khatma. They
 * scroll sideways when the labels do not fit.
 */
export function MyQuranTabs({
  value,
  onChange,
  testID = 'my-quran-tabs',
}: {
  value: MyQuranTab;
  onChange: (tab: MyQuranTab) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const startAligned = useStartAlignedScroll();

  return (
    <View accessibilityLabel={t('myQuran.tabsLabel')} accessibilityRole="tablist" testID={testID}>
      <ScrollView
        {...HIDDEN_SCROLL_INDICATORS}
        contentContainerStyle={{ gap: theme.space[2], paddingHorizontal: theme.space[5] }}
        horizontal
        // Edge to edge: the row cancels the screen's gutter and pads its content by the same amount.
        style={{ flexGrow: 0, marginHorizontal: -theme.space[5] }}
        {...startAligned}
      >
        {TABS.map((tab) => (
          <Chip
            key={tab}
            label={t(`myQuran.tabs.${tab}`)}
            onPress={() => onChange(tab)}
            role="tab"
            selected={tab === value}
            size="md"
            testID={`${testID}-${tab}`}
            variant="outlined"
          />
        ))}
      </ScrollView>
    </View>
  );
}
