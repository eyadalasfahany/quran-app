import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/**
 * The title row of the reading log sheet (screens/frames/home/ReadingLogSheet): the title at the start and a text
 * «إلغاء» at the end. Cancel closes without saving.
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
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2], minHeight: theme.size.touchTarget }} testID={testID}>
      <UiText accessibilityRole="header" style={{ flex: 1 }} variant="headline">
        {title}
      </UiText>
      <Pressable
        accessibilityLabel={cancelLabel}
        accessibilityRole="button"
        onPress={onCancel}
        style={{ alignItems: 'center', justifyContent: 'center', minHeight: theme.size.touchTarget, minWidth: theme.size.touchTarget }}
        testID={`${testID}-cancel`}
      >
        <UiText tone="brand" variant="body">
          {cancelLabel}
        </UiText>
      </Pressable>
    </View>
  );
}
