import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { type IconName, UiText, V2IconTile } from '@/shared/ui';

const CHART: IconName = { ios: 'chart.bar.fill', android: 'bar_chart' };

/**
 * The title row of the reading log sheet (screens/frames/redesign-v2/ReadingLogSheetV2): the brand chart tile, the Amiri
 * title, and a brand «إلغاء» at the end. Cancel closes without saving.
 */
export function ReadingLogSheetHeader({
  title,
  cancelLabel,
  onCancel,
  testID = 'reading-log-header',
}: {
  title: string;
  cancelLabel: string;
  onCancel: () => void;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }} testID={testID}>
      <V2IconTile icon={CHART} testID={`${testID}-icon`} />
      <UiText accessibilityRole="header" style={{ flex: 1, fontSize: 24, lineHeight: 32 }} variant="displaySm">
        {title}
      </UiText>
      <Pressable
        accessibilityLabel={cancelLabel}
        accessibilityRole="button"
        onPress={onCancel}
        style={{ alignItems: 'center', justifyContent: 'center', minHeight: theme.size.touchTarget, minWidth: theme.size.touchTarget }}
        testID={`${testID}-cancel`}
      >
        <UiText tone="brand" variant="subhead" weight={500}>
          {cancelLabel}
        </UiText>
      </Pressable>
    </View>
  );
}
