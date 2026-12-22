import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/** A khatma list section's title: 15 semibold, muted, a header for VoiceOver and TalkBack (frame KhatmaList). */
export function KhatmaSectionTitle({ title, testID = 'khatma-section-title' }: { title: string; testID?: string }) {
  const theme = useTheme();

  return (
    <View style={{ paddingHorizontal: theme.space[1] }} testID={testID}>
      <UiText accessibilityRole="header" tone="muted" variant="subhead" weight={600}>
        {title}
      </UiText>
    </View>
  );
}
