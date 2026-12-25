// The mode menu of frame FiqhModePicker (ADR 0114): «سريع» and «مفصّل», each with its description; the current one is checked.
import { useTranslation } from 'react-i18next';
import { I18nManager, Modal, Pressable, useWindowDimensions, View } from 'react-native';

import { MODAL_ORIENTATIONS } from '@/core/layout/modal-orientations';
import { useModalPresence } from '@/core/layout/open-modals';
import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText, useContrastColors } from '@/shared/ui';

import type { FiqhAnswerMode } from '../api/fiqh-api';

const CHECK: IconName = { ios: 'checkmark', android: 'check' };
const MODES: FiqhAnswerMode[] = ['fast', 'detailed'];

// The frame's 290 pt menu, kept at least 16 pt from either window edge.
const MENU_WIDTH = 290;
const MENU_OFFSET = 16;

/** Where the mode chip is in the window (`measureInWindow`): the menu opens under it, aligned with its start edge. */
export type FiqhMenuAnchor = { x: number; y: number; width: number; height: number };

/**
 * The menu's place: below the chip, its start edge on the chip's start edge (right in Arabic, left in English), moved in
 * only as far as needed to stay inside the window. It is placed by `start`: React Native swaps `left` and `right` in RTL.
 */
export function menuPlacement(anchor: FiqhMenuAnchor, windowWidth: number, rtl: boolean, gap: number) {
  const width = Math.min(MENU_WIDTH, windowWidth - 2 * MENU_OFFSET);
  const startInset = rtl ? windowWidth - (anchor.x + anchor.width) : anchor.x;
  const inset = Math.max(MENU_OFFSET, Math.min(startInset, windowWidth - width - MENU_OFFSET));
  return { top: anchor.y + anchor.height + gap, width, start: inset };
}

/**
 * The two-option menu under the mode chip. It opens over a dimmed scrim; a tap on the scrim, or Back, dismisses it
 * without a change. Each option is a radio with its description, and choosing one reports it with `onSelect`.
 */
export function FiqhModeMenu({
  anchor,
  mode,
  onSelect,
  onDismiss,
  testID = 'fiqh-mode-menu',
}: {
  anchor: FiqhMenuAnchor;
  mode: FiqhAnswerMode;
  onSelect: (mode: FiqhAnswerMode) => void;
  onDismiss: () => void;
  testID?: string;
}) {
  useModalPresence(true);
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const { width: windowWidth } = useWindowDimensions();
  const placement = menuPlacement(anchor, windowWidth, I18nManager.isRTL, theme.space[2]);

  return (
    <Modal
      animationType="none"
      navigationBarTranslucent
      onRequestClose={onDismiss}
      // the anchor is measured in window coordinates, so the modal must cover the status bar on Android as well
      statusBarTranslucent
      supportedOrientations={MODAL_ORIENTATIONS}
      transparent
      visible
    >
      <Pressable
        accessible={false}
        onPress={onDismiss}
        style={{ backgroundColor: theme.colors.scrim, bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 }}
        testID={`${testID}-scrim`}
      />
      <View
        accessibilityLabel={t('fiqh.mode.menu')}
        accessibilityRole="menu"
        style={{
          backgroundColor: theme.colors.surfaceRaised,
          borderColor: colors.cardStroke,
          borderRadius: theme.radius.xl,
          borderWidth: theme.stroke.hairline,
          paddingVertical: 6,
          position: 'absolute',
          ...placement,
          boxShadow: theme.shadows.glass,
        }}
        testID={testID}
      >
        {MODES.map((option, index) => {
          const checked = option === mode;
          const name = t(`fiqh.mode.${option}`);
          return (
            <View key={option}>
              {index > 0 ? <View style={{ backgroundColor: colors.cardStroke, height: theme.stroke.hairline, marginHorizontal: 14 }} /> : null}
              <Pressable
                accessibilityLabel={`${name}, ${t(`fiqh.mode.${option}Description`)}`}
                accessibilityRole="radio"
                accessibilityState={{ checked }}
                onPress={() => onSelect(option)}
                style={({ pressed }) => ({
                  alignItems: 'flex-start',
                  flexDirection: 'row',
                  gap: 10,
                  minHeight: theme.size.touchTarget,
                  opacity: pressed ? theme.opacity.pressed : 1,
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                })}
                testID={`${testID}-${option}`}
              >
                <View style={{ height: theme.size.iconMd, width: theme.size.iconMd }}>
                  {checked ? <Icon color={theme.colors.brand} name={CHECK} size={theme.size.iconMd} /> : null}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <UiText style={{ lineHeight: 22 }} variant="body" weight={600}>
                    {name}
                  </UiText>
                  <UiText style={{ lineHeight: 18 }} tone="muted" variant="caption" weight={400}>
                    {t(`fiqh.mode.${option}Description`)}
                  </UiText>
                </View>
              </Pressable>
            </View>
          );
        })}
      </View>
    </Modal>
  );
}
