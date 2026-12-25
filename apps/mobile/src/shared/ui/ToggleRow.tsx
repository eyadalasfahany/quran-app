import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import { ListRow } from './ListRow';
import { ThemedSwitch } from './ThemedSwitch';

export { switchThumbColor } from './ThemedSwitch';

// A setting that turns on and off, drawn with the platform switch (ADR 0012 §7).
// `accessory` sits before the switch in the trailing area (the daily goals' reminder bell).
export function ToggleRow({
  title,
  subtitle,
  value,
  onValueChange,
  onPress,
  separator,
  testID,
  accessory,
  titleAccessory,
  chevron,
}: {
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  onPress?: () => void;
  separator?: 'line' | 'strong';
  testID?: string;
  accessory?: ReactNode;
  /** Set on the title line, right after the title text (ListRow `titleAccessory`). */
  titleAccessory?: ReactNode;
  /** False drops the chevron of a pressable row (ListRow `chevron`). */
  chevron?: boolean;
}) {
  const theme = useTheme();

  const toggle = <ThemedSwitch label={subtitle ? `${title}, ${subtitle}` : title} onValueChange={onValueChange} testID={testID} value={value} />;

  return (
    <ListRow
      chevron={chevron}
      onPress={onPress}
      separator={separator}
      subtitle={subtitle}
      testID={testID ? `${testID}-row` : undefined}
      title={title}
      titleAccessory={titleAccessory}
      trailing={
        accessory === undefined ? (
          toggle
        ) : (
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2] }}>
            {accessory}
            {toggle}
          </View>
        )
      }
    />
  );
}
