// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

// The frame's primary button is 52 pt tall, like the suggestion sheet's (ADR 0106, frames FiqhAsk).
const BUTTON_HEIGHT = 52;
const BUSY_OPACITY = 0.7;

export type FiqhAskKind = 'ask' | 'retry' | 'busy' | 'new';

const LABEL_KEY = { ask: 'fiqh.ask', retry: 'fiqh.retry', busy: 'fiqh.searching', new: 'fiqh.new' } as const;

/**
 * The preview's one primary action: ask, try again, a new question, or the busy state while a run is in flight.
 * Busy is dimmed, reads as busy to screen readers, shows a spinner and takes no presses.
 */
export function FiqhAskButton({
  kind,
  onPress,
  disabled = false,
  testID = 'fiqh-ask',
}: {
  kind: FiqhAskKind;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const busy = kind === 'busy';
  const inactive = busy || disabled;
  const label = t(LABEL_KEY[kind]);

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: inactive }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        backgroundColor: theme.colors.brand,
        borderRadius: theme.radius.pill,
        flexDirection: 'row',
        gap: theme.space[2],
        justifyContent: 'center',
        minHeight: BUTTON_HEIGHT,
        opacity: busy ? BUSY_OPACITY : disabled ? theme.opacity.disabled : pressed ? theme.opacity.pressed : 1,
        paddingHorizontal: theme.space[5],
      })}
      testID={testID}
    >
      <UiText tone="onBrand" variant="headline" weight={600}>
        {label}
      </UiText>
      {busy ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <ActivityIndicator color={colors.onBrand} size="small" testID={`${testID}-spinner`} />
        </View>
      ) : null}
    </Pressable>
  );
}
