import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { IconButton } from '@/shared/ui';

import { BOOKMARK, BOOKMARK_FILL } from './NameCard';

const SHARE = { ios: 'square.and.arrow.up', android: 'share' } as const;

/** Bookmark and share under the name in the arch (frame «AsmaaDetailV2»): two raised 44 pt discs. */
export function NameActions({
  isFavourite,
  onFavouritePress,
  onSharePress,
  testID = 'name-actions',
}: {
  isFavourite: boolean;
  onFavouritePress: () => void;
  onSharePress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();

  return (
    <View style={{ flexDirection: 'row', gap: 12, justifyContent: 'center' }} testID={testID}>
      <IconButton
        icon={isFavourite ? BOOKMARK_FILL : BOOKMARK}
        label={isFavourite ? t('names.detail.favouriteRemove') : t('names.detail.favourite')}
        onPress={onFavouritePress}
        pressed={isFavourite}
        testID={`${testID}-favourite`}
        variant="raised"
      />
      <IconButton icon={SHARE} label={t('names.detail.share')} onPress={onSharePress} testID={`${testID}-share`} variant="raised" />
    </View>
  );
}
