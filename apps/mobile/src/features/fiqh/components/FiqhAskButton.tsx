// Frames FiqhAsk and FiqhError (screens/frames/fiqh).
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

// Primary 52 pt (frame FiqhAsk); the secondary retry 50 pt (frame FiqhError).
const BUTTON_HEIGHT = 52;
const RETRY_HEIGHT = 50;
const BUSY_OPACITY = 0.7;

export type FiqhAskKind = 'ask' | 'retry' | 'busy' | 'new';

const LABEL_KEY = { ask: 'fiqh.ask', retry: 'fiqh.retry', busy: 'fiqh.searching', new: 'fiqh.new' } as const;

/**
 * Ask, try again, a new question, or the busy state while a run is in flight.
 * Retry and other secondary buttons use a secondary style (surfaceRaised background, ink text, border).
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
  const isRetry = kind === 'retry';

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: inactive }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        backgroundColor: isRetry ? theme.colors.surfaceRaised : theme.colors.brand,
        borderColor: isRetry ? colors.cardStroke : undefined,
        borderRadius: theme.radius.pill,
        borderWidth: isRetry ? theme.stroke.hairline : 0,
        flexDirection: 'row',
        gap: theme.space[2],
        justifyContent: 'center',
        minHeight: isRetry ? RETRY_HEIGHT : BUTTON_HEIGHT,
        opacity: busy ? BUSY_OPACITY : disabled ? theme.opacity.disabled : pressed ? theme.opacity.pressed : 1,
        paddingHorizontal: theme.space[5],
        width: '100%',
      })}
      testID={testID}
    >
      <UiText tone={isRetry ? 'ink' : 'onBrand'} variant="headline" weight={600}>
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
