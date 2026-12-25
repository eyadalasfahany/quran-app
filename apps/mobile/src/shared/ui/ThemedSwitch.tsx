import { Platform, Switch } from 'react-native';

import { useTheme } from '@/core/theme';

/**
 * The switch thumb. iOS keeps the system thumb. Android's off thumb is ink-muted so it reads on the fill-secondary
 * track (3:1 or better in every theme); surface-raised there was near-invisible in dark.
 */
export function switchThumbColor(
  os: string,
  value: boolean,
  colors: { surfaceRaised: string; inkMuted: string },
): string | undefined {
  if (os === 'ios') {
    return undefined;
  }
  return value ? colors.surfaceRaised : colors.inkMuted;
}

/** The platform switch in the theme's colours (ADR 0012 §7), alone: a ToggleRow has it, and so does a card with its own header. */
export function ThemedSwitch({ label, value, onValueChange, testID }: { label: string; value: boolean; onValueChange: (value: boolean) => void; testID?: string }) {
  const theme = useTheme();

  return (
    <Switch
      accessibilityLabel={label}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      ios_backgroundColor={theme.colors.fillSecondary}
      onValueChange={onValueChange}
      testID={testID}
      thumbColor={switchThumbColor(Platform.OS, value, theme.colors)}
      trackColor={{ false: theme.colors.fillSecondary, true: theme.colors.brand }}
      value={value}
    />
  );
}
