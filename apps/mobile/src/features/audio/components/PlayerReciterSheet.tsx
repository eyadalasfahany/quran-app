import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spring, useSlideUp, useTheme } from '@/core/theme';
import { SearchField } from '@/shared/ui/SearchField';
import { UiText } from '@/shared/ui/UiText';

import { usePlayerPalette } from '../hooks/usePlayerPalette';
import { usePlayerSheetExit } from '../hooks/usePlayerSheetExit';
import { PlayerOverlay } from './PlayerOverlay';
import { PlayerHostContext, type PlayerHostValue } from './player-host-context';
import { beginPlayerDrag, followPlayerDrag, releasePlayerDrag } from './player-motion';
import { PlayerReciterList } from './PlayerReciterList';

// The reader sheets' corner and grabber inset, as in PlayerMoreSheet.
const SHEET_RADIUS = 28;
const GRABBER_TOP = 10;
// The sheet takes most of the window so the list has room to scroll above the keyboard.
const SHEET_HEIGHT_RATIO = 0.85;

/**
 * The reciters sheet that «تغيير» opens: a title, a search field and the reciters list (switch, download, cancel).
 * Like PlayerMoreSheet it is drawn in the player's overlay, because the player is itself a native modal.
 * A downward drag closes it, with the player's own drag rules: the sheet gives its list a host of its own, so a drag that
 * starts with the list at its top moves the sheet, never the player behind it.
 */
export function PlayerReciterSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const palette = usePlayerPalette();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const slide = useSlideUp();
  const exit = usePlayerSheetExit(onClose);
  const { dismiss } = exit;
  const [query, setQuery] = useState('');
  const config = useMemo(() => spring(), []);
  const offset = useSharedValue(0);
  const anchor = useSharedValue(0);
  const anchorY = useSharedValue(0);
  const scrollOffset = useSharedValue(0);
  const scrollTouched = useSharedValue(false);
  const drag = useMemo(() => ({ anchor, anchorY, offset }), [anchor, anchorY, offset]);
  const pan = usePanGesture({
    activeOffsetY: 10,
    failOffsetX: [-20, 20],
    onActivate: (event) => {
      'worklet';
      beginPlayerDrag(drag, event.translationY);
    },
    onUpdate: (event) => {
      'worklet';
      followPlayerDrag(drag, event.translationY, scrollTouched.value && scrollOffset.value > 0);
    },
    onDeactivate: (event) => {
      'worklet';
      releasePlayerDrag(drag, event.velocityY, height, config, dismiss);
    },
  });
  const dragStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.value }],
  }));
  // The list's PlayerScrollView reads this host: its scroll pairs with the sheet's pan, not the player's.
  const sheetHost = useMemo<PlayerHostValue>(
    () => ({
      close: dismiss,
      panGesture: pan,
      scrollOffset,
      scrollTouched,
      // Never read the player's host here: its value changes when an overlay is set, which would loop this sheet.
      setOverlay: () => undefined,
    }),
    [dismiss, pan, scrollOffset, scrollTouched],
  );

  // Android back closes the sheet first.
  useEffect(() => {
    if (!visible) {
      return undefined;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      dismiss();
      return true;
    });
    return () => {
      subscription.remove();
    };
  }, [dismiss, visible]);

  if (!visible) {
    return null;
  }

  return (
    <PlayerOverlay>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root} testID="player-reciters-overlay">
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.scrim }, exit.scrimStyle]}>
          <Pressable
            accessible={false}
            onPress={exit.dismiss}
            style={StyleSheet.absoluteFill}
            testID="player-reciters-scrim"
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          entering={slide.entering}
          style={[
            {
              paddingHorizontal: theme.space[2],
              height: height * SHEET_HEIGHT_RATIO,
              paddingBottom: Math.max(insets.bottom, theme.space[2]),
            },
            exit.sheetStyle,
          ]}
          testID="player-reciters-sheet"
        >
          <PlayerHostContext.Provider value={sheetHost}>
            <GestureDetector gesture={pan}>
              <Animated.View
                style={[
                  {
                    backgroundColor: theme.colors.surfacePage,
                    borderColor: palette.line,
                    borderRadius: SHEET_RADIUS,
                    borderWidth: theme.stroke.hairline,
                    flex: 1,
                    gap: theme.space[2],
                    paddingBottom: theme.space[3],
                    paddingHorizontal: theme.space[3],
                  },
                  dragStyle,
                ]}
                testID="player-reciters-surface"
              >
                <View style={{ alignItems: 'center', paddingTop: GRABBER_TOP }}>
                  <View
                    style={{
                      backgroundColor: palette.line,
                      borderRadius: theme.size.grabberRadius,
                      height: theme.size.grabberHeight,
                      width: theme.size.grabberWidth,
                    }}
                  />
                </View>
                <View
                  style={{
                    alignItems: 'center',
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    paddingStart: theme.space[2],
                  }}
                >
                  <UiText accessibilityRole="header" variant="title" weight={600}>
                    {t('player.reciters.title')}
                  </UiText>
                  <Pressable
                    accessibilityLabel={t('player.more.done')}
                    accessibilityRole="button"
                    onPress={exit.dismiss}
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
                <PlayerReciterList query={query} />
              </Animated.View>
            </GestureDetector>
          </PlayerHostContext.Provider>
        </Animated.View>
      </KeyboardAvoidingView>
    </PlayerOverlay>
  );
}

const styles = StyleSheet.create({
  root: {
    bottom: 0,
    justifyContent: 'flex-end',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
});
