import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

/** The compact result kept just above the keyboard while a field is focused: zakatable wealth and the zakat figure. */
export function ZakatResultBar({
  zakatableLabel,
  zakatable,
  dueLabel,
  due,
  hidden = false,
  bottomInset = 0,
  testID,
}: {
  zakatableLabel: string;
  zakatable: string;
  dueLabel: string;
  due: string;
  /** Hidden between fields: it stays mounted, so moving focus does not remount it. */
  hidden?: boolean;
  /** Extra space under the bar so it clears the home indicator and navigation bar. */
  bottomInset?: number;
  testID: string;
}) {
  const theme = useTheme();
  const stroke = useContrastColors().cardStroke;

  return (
    <View
      accessibilityLabel={`${zakatableLabel}: ${zakatable}. ${dueLabel}: ${due}`}
      accessibilityRole="summary"
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: stroke,
        borderTopWidth: theme.stroke.hairline,
        display: hidden ? 'none' : 'flex',
        flexDirection: 'row',
        gap: theme.space[4],
        paddingBottom: bottomInset + theme.space[4],
        paddingHorizontal: theme.space[4],
        paddingTop: theme.space[3],
      }}
      testID={testID}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <UiText tone="muted" variant="caption">
          {zakatableLabel}
        </UiText>
        <UiText variant="subhead" weight={600}>
          {zakatable}
        </UiText>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <UiText tone="muted" variant="caption">
          {dueLabel}
        </UiText>
        <UiText tone="brand" variant="subhead" weight={600}>
          {due}
        </UiText>
      </View>
    </View>
  );
}
