import { Pressable, ScrollView, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { CollectionCover, UiText } from '@/shared/ui';
import { useStartAlignedScroll } from '@/shared/ui/useStartAlignedScroll';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { useTranslation } from 'react-i18next';

const RAIL_ITEM_WIDTH = 88;

export type DuaBookRailItem = {
  id: string;
  /** The book's name, drawn on its cover and spoken with the count. */
  name: string;
  /** The count line under the cover, «٤٥ دعاءً». */
  countText: string;
  /** The collection the cover is drawn from. */
  collectionSlug: string;
  onPress: () => void;
};

/**
 * The hadith dua books on Duas home (screens/, #DuasHomeV2, «كتب الحديث»): a horizontal rail of collection covers in the
 * rail size, the count under each. It opens at the first book on the right in Arabic, and a short rail starts at the start
 * edge without stretching. Each book is one button: VoiceOver reads its name and count, not the cover.
 */
export function DuaBookRail({
  items,
  bleed = 0,
  testID = 'duas-book-rail',
}: {
  items: readonly DuaBookRailItem[];
  /** The page's gutter: the rail scrolls to the column's outer edge and still starts in line with the cards. */
  bleed?: number;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const startAligned = useStartAlignedScroll();

  return (
    <ScrollView
      {...HIDDEN_SCROLL_INDICATORS}
      {...startAligned}
      contentContainerStyle={{ gap: 14, paddingBottom: 10, paddingHorizontal: bleed, paddingTop: 2 }}
      horizontal
      style={{ marginHorizontal: -bleed }}
      testID={testID}
    >
      {items.map((item) => (
        <Pressable
          accessibilityLabel={t('common.a11yPair', { label: item.name, title: item.countText })}
          accessibilityRole="button"
          key={item.id}
          onPress={item.onPress}
          style={({ pressed }) => ({
            alignItems: 'center',
            gap: theme.space[2],
            opacity: pressed ? theme.opacity.pressed : 1,
            width: RAIL_ITEM_WIDTH,
          })}
          testID={`${testID}-${item.id}`}
        >
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <CollectionCover size="rail" slug={item.collectionSlug} title={item.name} />
          </View>
          <UiText style={{ fontSize: 12 }} tone="muted" variant="caption">
            {item.countText}
          </UiText>
        </Pressable>
      ))}
    </ScrollView>
  );
}
