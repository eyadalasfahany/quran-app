// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

const PILL_HEIGHT = 26;
// The 44 pt hit area: the pill's 26 pt plus 9 pt above and below, kept out of the layout by the negative margin.
const HIT_HEIGHT = 44;
const HIT_OVERLAP = (HIT_HEIGHT - PILL_HEIGHT) / 2;

/**
 * The citation pill after a quote (frame FiqhChatAnswer). With `onPress` it is a button with a 44 pt hit area and the
 * label «فتح المقطع»; without it, it is plain text (the nearest places have no passage to open).
 */
export function FiqhCitationChip({ label, onPress, testID }: { label: string; onPress?: () => void; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();

  const pill = (
    <View
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.cardStroke,
        borderRadius: theme.radius.pill,
        borderWidth: theme.stroke.hairline,
        height: PILL_HEIGHT,
        justifyContent: 'center',
        paddingHorizontal: 10,
      }}
    >
      <UiText style={{ lineHeight: 18 }} tone="muted" variant="caption" weight={400}>
        {label}
      </UiText>
    </View>
  );

  if (onPress === undefined) {
    return (
      <View accessibilityLabel={label} accessibilityRole="text" style={{ alignSelf: 'flex-start' }} testID={testID}>
        {pill}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityLabel={t('fiqh.chip', { citation: label })}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        alignSelf: 'flex-start',
        justifyContent: 'center',
        marginVertical: -HIT_OVERLAP,
        minHeight: HIT_HEIGHT,
        opacity: pressed ? theme.opacity.pressed : 1,
      })}
      testID={testID}
    >
      {pill}
    </Pressable>
  );
}
