import { ToggleRow } from '@/shared/ui/ToggleRow';
import { V2ListGroup } from '@/shared/ui/V2ListGroup';

import { effectiveCategories, toggleCategory } from '../copy/categories';
import type { RoomCategoryView } from './types';

/**
 * The categories a room draws its questions from, as a list of switches (plan §2). Every category starts on while the room
 * has no choice (it means all); switching one off narrows it, and switching them all back on returns to «all».
 */
export function CategoriesPicker({
  categories,
  selected,
  onChange,
  testID = 'categories-picker',
}: {
  categories: readonly RoomCategoryView[];
  /** The stored choice: empty means every category. */
  selected: readonly string[];
  onChange: (next: string[]) => void;
  testID?: string;
}) {
  const all = categories.map((category) => category.slug);
  const on = effectiveCategories(selected, all);

  return (
    <V2ListGroup testID={testID}>
      {categories.map((category) => (
        <ToggleRow
          key={category.slug}
          onValueChange={() => onChange(toggleCategory(selected, category.slug, all))}
          testID={`${testID}-${category.slug}`}
          title={category.name}
          value={on.includes(category.slug)}
        />
      ))}
    </V2ListGroup>
  );
}
