import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon } from '@/shared/ui/Icon';

import { usePlayerPalette } from '../hooks/usePlayerPalette';
import { useReciterFavourite } from '../hooks/useReciterFavourite';
import { HEART_FILLED_ICON, HEART_ICON } from './player-icons';

// The reciter's heart (ADR 0116 decision 9): outline when the reciter is not a favourite, filled in the rose tone when
// it is. The state is local (user.db); there is nothing to show or toggle without a reciter.
export function PlayerFavoriteButton({ reciterId }: { reciterId: number | null }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const palette = usePlayerPalette();
  const [favourite, toggle] = useReciterFavourite(reciterId);

  return (
    <Pressable
      accessibilityLabel={favourite ? t('player.favoriteRemove') : t('player.favoriteAdd')}
      accessibilityRole="button"
      accessibilityState={{ disabled: reciterId === null, selected: favourite }}
      disabled={reciterId === null}
      onPress={toggle}
      style={({ pressed }) => ({
        alignItems: 'center',
        backgroundColor: pressed ? palette.glassStroke : palette.glassFill,
        borderRadius: theme.radius.pill,
        height: theme.size.touchTarget,
        justifyContent: 'center',
        width: theme.size.touchTarget,
      })}
      testID="player-favorite"
    >
      <Icon
        color={favourite ? theme.colors.tileRoseInk : palette.ink}
        name={favourite ? HEART_FILLED_ICON : HEART_ICON}
        size={20}
        testID="player-favorite-icon"
      />
    </Pressable>
  );
}
