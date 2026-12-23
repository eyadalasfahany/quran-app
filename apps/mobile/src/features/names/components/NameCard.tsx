import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { IconButton, UiText, V2Card } from '@/shared/ui';
import { SurahNumberBadge } from '@/features/library/components/SurahNumberBadge';

import type { NameSummary } from '../data/model';

export const BOOKMARK = { ios: 'bookmark', android: 'bookmark_border' } as const;
export const BOOKMARK_FILL = { ios: 'bookmark.fill', android: 'bookmark' } as const;

/** A name in the grid (frame «AsmaaListV2»): the gold arch number badge, the bookmark, and the name (Amiri 28) as stored. */
export function NameCard({
  item,
  onPress,
  onFavouritePress,
  testID = 'name-card',
}: {
  item: NameSummary;
  onPress: () => void;
  onFavouritePress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();

  return (
    <V2Card
      accessibilityLabel={t('names.card.a11y', { position: item.position })}
      onPress={onPress}
      style={{ gap: 6, paddingBottom: 18, paddingHorizontal: 14, paddingTop: 12 }}
      testID={testID}
    >
      <View style={{ alignItems: 'flex-start', flexDirection: 'row', justifyContent: 'space-between' }}>
        <SurahNumberBadge number={item.position} testID={`${testID}-number`} />
        <IconButton
          icon={item.isFavourite ? BOOKMARK_FILL : BOOKMARK}
          label={item.isFavourite ? t('names.detail.favouriteRemove') : t('names.detail.favourite')}
          onPress={onFavouritePress}
          pressed={item.isFavourite}
          testID={`${testID}-favourite`}
          variant="plain"
        />
      </View>
      <UiText align="center" style={{ fontSize: 28, lineHeight: 44 }} variant="displaySm">
        {item.nameAr}
      </UiText>
    </V2Card>
  );
}
