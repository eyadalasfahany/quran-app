import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { IconButton } from '@/shared/ui';
import { IndexCard } from '@/features/library/components/IndexCard';

import type { NameSummary } from '../data/model';
import { BOOKMARK, BOOKMARK_FILL } from './NameCard';

/** The list view of the 99 Names (frame «AsmaaListV2», list segment): Index v2 card rows with the bookmark at the end. */
export function NamesList({
  items,
  onOpen,
  onFavouritePress,
  testID = 'names-list',
}: {
  items: NameSummary[];
  onOpen: (slug: string) => void;
  onFavouritePress: (slug: string) => void;
  testID?: string;
}) {
  const { t } = useTranslation();

  return (
    <View style={{ gap: 10 }} testID={testID}>
      {items.map((item) => (
        <IndexCard
          accessibilityLabel={t('names.card.a11y', { position: item.position })}
          key={item.nameSlug}
          number={item.position}
          onPress={() => onOpen(item.nameSlug)}
          testID={`${testID}-item-${item.position}`}
          title={item.nameAr}
          trailingAccessory={
            <IconButton
              icon={item.isFavourite ? BOOKMARK_FILL : BOOKMARK}
              label={item.isFavourite ? t('names.detail.favouriteRemove') : t('names.detail.favourite')}
              onPress={() => onFavouritePress(item.nameSlug)}
              pressed={item.isFavourite}
              testID={`${testID}-item-${item.position}-favourite`}
              variant="plain"
            />
          }
        />
      ))}
    </View>
  );
}
