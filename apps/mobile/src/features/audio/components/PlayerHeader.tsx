import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import { usePlayerPalette } from '../hooks/usePlayerPalette';
import { MINIMIZE_ICON, MORE_ICON } from './player-icons';
import { PlayerIconButton } from './PlayerIconButton';

// Minimize closes the full player (its start). The centre reads «يُتلى الآن» over the surah name. «•••» (its end, 44 pt)
// opens the playback options sheet: speed and the ayah range (ADR 0116 decision 5).
export function PlayerHeader({ onMinimize, onMore, surah }: { onMinimize: () => void; onMore: () => void; surah: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const palette = usePlayerPalette();

  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
      <PlayerIconButton
        background={palette.glassFill}
        glyphColor={palette.ink}
        glyphSize={24}
        hitSize={44}
        icon={MINIMIZE_ICON}
        label={t('player.minimize')}
        onPress={onMinimize}
        testID="player-minimize"
      />
      <View style={{ alignItems: 'center', flex: 1, gap: 2, paddingHorizontal: theme.space[2] }}>
        <UiText style={{ color: palette.muted }} variant="caption" weight={500}>
          {t('player.nowPlaying')}
        </UiText>
        <UiText style={{ color: palette.ink }} testID="player-header-surah" variant="subhead" weight={600}>
          {surah}
        </UiText>
      </View>
      <PlayerIconButton
        background={palette.glassFill}
        glyphColor={palette.ink}
        glyphSize={18}
        hitSize={44}
        icon={MORE_ICON}
        label={t('player.more.open')}
        onPress={onMore}
        testID="player-more"
      />
    </View>
  );
}
