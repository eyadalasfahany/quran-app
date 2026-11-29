import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/** A gold pill with a short count: «٣ مرات», «مرة واحدة». Centred on the cross axis of its parent. */
export function PrayerGuideChip({ label, testID = 'prayer-guide-chip' }: { label: string; testID?: string }) {
  const theme = useTheme();

  return (
    <View
      style={{
        alignSelf: 'center',
        backgroundColor: theme.colors.tileGold,
        borderRadius: theme.radius.pill,
        paddingHorizontal: 10,
        paddingVertical: 3,
      }}
      testID={testID}
    >
      <UiText style={{ color: theme.colors.tileGoldInk, lineHeight: 18 }} variant="caption" weight={600}>
        {label}
      </UiText>
    </View>
  );
}
