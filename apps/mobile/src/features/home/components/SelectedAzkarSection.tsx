import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { V2SectionHeader } from '@/shared/ui';

import { SelectedAzkarCard } from './SelectedAzkarCard';

// Scene cards in the rail are 12 pt apart (frame «HomeV2»).
const RAIL_GAP = 12;

export type SelectedAzkarItem = {
  id: string;
  title: string;
  progressText: string;
  /** 0 to 1 for the current period. */
  fraction: number;
};

/**
 * «أذكار مختارة» on Home (frame «HomeV2», ADR 0034 §2): the session categories with today's progress, as a rail of
 * scene cards, and «عرض الكل» to the Azkar home. Nothing is drawn without a session.
 */
export function SelectedAzkarSection({
  items,
  onOpen,
  onSeeAll,
  testID = 'home-selected-azkar',
}: {
  items: readonly SelectedAzkarItem[];
  onOpen: (id: string) => void;
  onSeeAll: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (items.length === 0) {
    return null;
  }

  return (
    <View style={{ gap: theme.space[2] }} testID={testID}>
      <V2SectionHeader actionLabel={t('home.selectedAzkar.all')} onAction={onSeeAll} size="lg" testID={`${testID}-header`} title={t('home.selectedAzkar.heading')} />
      <ScrollView
        contentContainerStyle={{ gap: RAIL_GAP, paddingHorizontal: theme.size.gutterHome }}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -theme.size.gutterHome }}
        testID={`${testID}-list`}
      >
        {items.map((item) => (
          <SelectedAzkarCard
            categoryId={item.id}
            fraction={item.fraction}
            key={item.id}
            onPress={() => onOpen(item.id)}
            progressText={item.progressText}
            testID={`${testID}-${item.id}`}
            title={item.title}
          />
        ))}
      </ScrollView>
    </View>
  );
}
