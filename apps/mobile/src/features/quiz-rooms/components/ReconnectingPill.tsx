import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

/** «جارٍ إعادة الاتصال…»: a small pill while the room's connection is coming back. It says so once, to a screen reader. */
export function ReconnectingPill({ label, testID = 'reconnecting-pill' }: { label: string; testID?: string }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={{
        alignItems: 'center',
        alignSelf: 'center',
        backgroundColor: colors.chip,
        borderRadius: 999,
        flexDirection: 'row',
        gap: 8,
        minHeight: 32,
        paddingHorizontal: 14,
      }}
      testID={testID}
    >
      <View style={{ backgroundColor: colors.goldBright, borderRadius: 4, height: 8, width: 8 }} />
      <UiText style={{ color: colors.goldInk, fontSize: 13 }} variant="caption">
        {label}
      </UiText>
    </View>
  );
}
