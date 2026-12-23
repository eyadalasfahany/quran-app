import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { SheetSurface } from '@/features/reader/components/ModalSheet';
import { SearchField } from '@/shared/ui/SearchField';
import { UiText } from '@/shared/ui/UiText';

import { usePlayerPalette } from '../hooks/usePlayerPalette';
import { PlayerOverlay } from './PlayerOverlay';
import { PlayerReciterList } from './PlayerReciterList';

/**
 * The reciters sheet that «تغيير» opens: a title, a search field and the reciters list (switch, download, cancel). It is
 * the app's sheet (ADR 0139), drawn in the player's overlay because the player is itself a native modal. The title and the
 * search field stay above the list, and typing lifts the sheet to full.
 */
export function PlayerReciterSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const palette = usePlayerPalette();
  const [query, setQuery] = useState('');

  if (!visible) {
    return null;
  }

  return (
    <PlayerOverlay>
      <View style={StyleSheet.absoluteFill} testID="player-reciters-overlay">
        <SheetSurface
          header={({ close }) => (
            <>
              <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
                <UiText accessibilityRole="header" variant="title" weight={600}>
                  {t('player.reciters.title')}
                </UiText>
                <Pressable
                  accessibilityLabel={t('player.more.done')}
                  accessibilityRole="button"
                  onPress={close}
                  style={{
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: theme.size.touchTarget,
                    minWidth: theme.size.touchTarget,
                    paddingHorizontal: theme.space[2],
                  }}
                  testID="player-reciters-done"
                >
                  <UiText style={{ color: palette.accent }} variant="headline" weight={600}>
                    {t('player.more.done')}
                  </UiText>
                </Pressable>
              </View>
              <SearchField
                onChangeText={setQuery}
                onSubmit={setQuery}
                placeholder={t('listen.search.placeholder')}
                testID="player-reciters-search"
                value={query}
              />
            </>
          )}
          onClose={onClose}
          surface="surfacePage"
          testID="player-reciters-sheet"
        >
          <PlayerReciterList query={query} />
        </SheetSurface>
      </View>
    </PlayerOverlay>
  );
}
