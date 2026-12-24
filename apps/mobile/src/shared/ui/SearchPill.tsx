import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';

import { Icon, type IconName } from './Icon';
import { UiText } from './UiText';
import { useContrastColors } from './useContrastColors';

const MAGNIFIER: IconName = { ios: 'magnifyingglass', android: 'search' };

/**
 * A search field that is a button: it looks like the SearchField and opens a search screen on a tap, so the field
 * itself never takes the focus. `label` is the visible text and the accessibility label.
 */
export function SearchPill({ label, onPress, testID = 'search-pill' }: { label: string; onPress: () => void; testID?: string }) {
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        {
          alignItems: 'center',
          alignSelf: 'stretch',
          backgroundColor: theme.colors.surfaceRaised,
          borderColor: colors.line,
          borderRadius: theme.radius.pill,
          borderWidth: theme.stroke.hairline,
          flexDirection: 'row',
          gap: 12,
          minHeight: 48,
          paddingHorizontal: 18,
        },
        pressed ? { opacity: theme.opacity.pressed } : null,
      ]}
      testID={testID}
    >
      <Icon color={theme.colors.inkMuted} name={MAGNIFIER} size={theme.size.iconMd} />
      <UiText numberOfLines={1} style={{ flex: 1, minWidth: 0 }} tone="muted" variant="subhead">
        {label}
      </UiText>
    </Pressable>
  );
}
