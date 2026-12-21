import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/** A short note over the reader's pages (frames MushafOfferDeclined and MushafReturn). Polite, so it does not interrupt. */
export function MushafRiwayahNote({ message, testID }: { message: string; testID?: string }) {
  const theme = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        backgroundColor: theme.colors.fillSecondary,
        borderRadius: theme.radius.md,
        marginHorizontal: theme.space[4],
        paddingHorizontal: theme.space[3],
        paddingVertical: theme.space[2],
      }}
      testID={testID}
    >
      <UiText variant="caption">{message}</UiText>
    </View>
  );
}
