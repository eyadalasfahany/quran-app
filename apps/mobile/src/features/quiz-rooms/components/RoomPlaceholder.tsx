import { ActivityIndicator, View } from 'react-native';

import { useTheme } from '@/core/theme';

/** What the room screen shows while its state is loading: a quiet spinner in the content column. */
export function RoomPlaceholder({ testID = 'room-placeholder' }: { testID?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 48 }} testID={testID}>
      <ActivityIndicator color={colors.inkMuted} />
    </View>
  );
}
