// One madhhab or the fatwas in the source sheet: its title, a status line, and its switch (frame FiqhSourceFilter).
// When it is on and has books, a «اضغط لاختيار …» line opens its list under the row.
import type { ReactNode } from 'react';
import { Platform, Pressable, Switch, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

import { switchThumbColor } from '@/shared/ui/ToggleRow';

export function FiqhSourceBranchRow({
  title,
  subtitle,
  on,
  locked = false,
  lockedHint,
  onToggle,
  pickLabel,
  expanded = false,
  onTogglePick,
  children,
  testID,
}: {
  title: string;
  /** The status line: «N كتب من M», or «لن يُبحث فيه» when it is off. */
  subtitle?: string;
  on: boolean;
  /** The last branch that is on: its switch is disabled, so one source always stays searched. */
  locked?: boolean;
  /** What a locked switch says about why it cannot be turned off. */
  lockedHint?: string;
  onToggle: (value: boolean) => void;
  /** The line that opens the book or author list. Omitted when there is nothing to pick. */
  pickLabel?: string;
  expanded?: boolean;
  onTogglePick?: () => void;
  children?: ReactNode;
  testID?: string;
}) {
  const theme = useTheme();
  const colors = useContrastColors();
  const id = testID ?? `fiqh-source-branch-${title}`;

  return (
    <View style={{ gap: theme.space[2] }} testID={id}>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3], minHeight: theme.size.touchTarget }}>
        <View style={{ flex: 1, gap: theme.space[1] / 2 }}>
          <UiText variant="body" weight={600}>
            {title}
          </UiText>
          {subtitle ? (
            <UiText style={{ lineHeight: 18 }} tone="muted" variant="caption" weight={400}>
              {subtitle}
            </UiText>
          ) : null}
        </View>
        <Switch
          accessibilityHint={locked ? lockedHint : undefined}
          accessibilityLabel={title}
          accessibilityRole="switch"
          accessibilityState={{ checked: on, disabled: locked }}
          disabled={locked}
          ios_backgroundColor={theme.colors.fillSecondary}
          onValueChange={onToggle}
          testID={`${id}-switch`}
          thumbColor={switchThumbColor(Platform.OS, on, theme.colors)}
          trackColor={{ false: theme.colors.fillSecondary, true: theme.colors.brand }}
          value={on}
        />
      </View>
      {pickLabel !== undefined && onTogglePick ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityLabel={pickLabel}
          onPress={onTogglePick}
          style={({ pressed }) => ({
            alignSelf: 'flex-start',
            minHeight: theme.size.touchTarget,
            justifyContent: 'center',
            opacity: pressed ? theme.opacity.pressed : 1,
          })}
          testID={`${id}-pick`}
        >
          <UiText style={{ lineHeight: 20 }} tone="brand" variant="subhead" weight={600}>
            {pickLabel}
          </UiText>
        </Pressable>
      ) : null}
      {expanded ? (
        <View style={{ borderColor: colors.cardStroke, borderTopWidth: theme.stroke.hairline, gap: theme.space[1] / 2, paddingTop: theme.space[1] }}>
          {children}
        </View>
      ) : null}
    </View>
  );
}
