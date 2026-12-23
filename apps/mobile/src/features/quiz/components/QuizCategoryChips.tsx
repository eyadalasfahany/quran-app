import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';

import { useTheme } from '@/core/theme';
import { Chip } from '@/shared/ui/Chip';
import { useStartAlignedScroll } from '@/shared/ui/useStartAlignedScroll';

export type QuizCategoryOption = { slug: string; name: string };

/**
 * The category filters of the quiz lists: «الكل» first, then one chip per category, in the pack's order. One is selected at a
 * time. The row bleeds past the screen's gutter; pressing the selected category again keeps it (use «الكل» to clear).
 */
export function QuizCategoryChips({
  categories,
  selected,
  allLabel,
  onSelect,
  allSelected = selected === null,
  onSelectAll = () => onSelect(null),
  extra,
  testID,
}: {
  categories: readonly QuizCategoryOption[];
  /** A category slug, or null for every category. */
  selected: string | null;
  allLabel: string;
  onSelect: (slug: string | null) => void;
  /** Whether «الكل» is on, when the row holds more filters than the categories. */
  allSelected?: boolean;
  onSelectAll?: () => void;
  /** Chips between «الكل» and the categories (right and wrong). */
  extra?: ReactNode;
  testID?: string;
}) {
  const { space } = useTheme();
  const startAligned = useStartAlignedScroll();

  return (
    <ScrollView
      contentContainerStyle={{ flexGrow: 1, gap: space[2], paddingHorizontal: space[5] }}
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      // The row scrolls to the window's edges, past the screen's gutter.
      style={{ marginHorizontal: -space[5] }}
      testID={testID}
      {...startAligned}
    >
      <Chip label={allLabel} onPress={onSelectAll} selected={allSelected} testID={testID ? `${testID}-all` : undefined} />
      {extra}
      {categories.map((category) => (
        <Chip
          key={category.slug}
          label={category.name}
          onPress={() => onSelect(category.slug)}
          selected={selected === category.slug}
          testID={testID ? `${testID}-${category.slug}` : undefined}
        />
      ))}
    </ScrollView>
  );
}
