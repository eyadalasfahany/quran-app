import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSlideUp, useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import { usePlayerPalette } from '../hooks/usePlayerPalette';
import { usePlayerSheetExit } from '../hooks/usePlayerSheetExit';
import { PlayerChoiceRow } from './PlayerChoiceRow';
import { PlayerOverlay } from './PlayerOverlay';

export type PlayerChoice<T extends string | number> = { value: T; label: string; disabled?: boolean };

// A small action sheet for a list of mutually exclusive choices (HIG pop-up button). The app has no native menu
// library, so the sheet is drawn here: it slides up over a scrim, and Cancel, the scrim, Android back and a choice
// close it. Closing slides it back down (a fade under Reduce Motion) and calls `onClose` once it has left.
// The player is dark in every theme, so the sheet takes the player's tokens.
export function PlayerChoiceMenu<T extends string | number>({
  visible,
  title,
  choices,
  selected,
  onSelect,
  onClose,
  testID,
}: {
  visible: boolean;
  title: string;
  choices: PlayerChoice<T>[];
  selected: T;
  onSelect: (value: T) => void;
  onClose: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const palette = usePlayerPalette();
  const insets = useSafeAreaInsets();
  const slide = useSlideUp();
  const exit = usePlayerSheetExit(onClose);
  const { dismiss } = exit;
  const card = {
    backgroundColor: palette.bg,
    borderColor: palette.line,
    borderRadius: theme.radius.lg,
    borderWidth: theme.stroke.hairline,
    overflow: 'hidden' as const,
  };

  // Android back closes the menu first. It is added after the player's own handler, so it runs first.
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

  // Not a React Native Modal: the player is itself a native modal, and iOS silently refuses to present a
  // second one from it. The menu is drawn in the player host's overlay instead.
  return (
    <PlayerOverlay>
      <View style={styles.root} testID={testID ? `${testID}-overlay` : undefined}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.scrim }, exit.scrimStyle]}>
          <Pressable
            accessible={false}
            onPress={exit.dismiss}
            style={StyleSheet.absoluteFill}
            testID={testID ? `${testID}-scrim` : undefined}
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          entering={slide.entering}
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, theme.space[2]) }, exit.sheetStyle]}
          testID={testID}
        >
          <View style={card}>
            <View style={{ paddingHorizontal: theme.space[4], paddingVertical: theme.space[3] }}>
              <UiText accessibilityRole="header" style={{ color: palette.muted }} variant="label" weight={500}>
                {title}
              </UiText>
            </View>
            {choices.map((choice) => (
              <PlayerChoiceRow
                checked={choice.value === selected}
                disabled={choice.disabled}
                key={String(choice.value)}
                label={choice.label}
                onPress={() => {
                  onSelect(choice.value);
                  exit.dismiss();
                }}
                testID={testID ? `${testID}-${String(choice.value)}` : undefined}
              />
            ))}
          </View>
          <View style={card}>
            <Pressable
              accessibilityLabel={t('player.menu.cancel')}
              accessibilityRole="button"
              onPress={exit.dismiss}
              style={({ pressed }) => ({
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: theme.size.touchTarget,
                backgroundColor: pressed ? palette.glassFill : 'transparent',
              })}
              testID={testID ? `${testID}-cancel` : undefined}
            >
              <UiText style={{ color: palette.accent }} variant="headline" weight={600}>
                {t('player.menu.cancel')}
              </UiText>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </PlayerOverlay>
  );
}

const styles = StyleSheet.create({
  root: { bottom: 0, justifyContent: 'flex-end', left: 0, position: 'absolute', right: 0, top: 0 },
  sheet: { gap: 8, paddingHorizontal: 8 },
});
