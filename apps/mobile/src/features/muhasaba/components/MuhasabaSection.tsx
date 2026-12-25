import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, type IconName, spokenComma, UiText, V2Card } from '@/shared/ui';

const CHECK: IconName = { ios: 'checkmark', android: 'check' };
const DOWN: IconName = { ios: 'chevron.down', android: 'keyboard_arrow_down' };
const UP: IconName = { ios: 'chevron.up', android: 'keyboard_arrow_up' };

/** A part of the day that opens and closes (frame «Muhasaba»): its name, its count and its deeds. `gold` marks Friday's. */
export function MuhasabaSection({
  title,
  countLabel,
  complete,
  open,
  onToggle,
  gold = false,
  children,
  testID,
}: {
  title: string;
  /** «٥ من ٧». */
  countLabel: string;
  complete: boolean;
  open: boolean;
  onToggle: () => void;
  gold?: boolean;
  children: ReactNode;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const locale = useLocale();

  return (
    <V2Card style={{ padding: 0, ...(gold ? { borderColor: colors.gold } : null) }} testID={testID} variant={gold ? 'gold' : 'plain'}>
      <Pressable
        accessibilityLabel={[title, countLabel].join(spokenComma(locale))}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={({ pressed }) => [
          { alignItems: 'center', flexDirection: 'row', gap: theme.space[3], minHeight: 52, paddingHorizontal: theme.space[4], paddingVertical: theme.space[2] },
          pressed ? { opacity: theme.opacity.pressed } : null,
        ]}
        testID={testID ? `${testID}-header` : undefined}
      >
        <UiText style={{ flex: 1, fontSize: 20, lineHeight: 30 }} variant="displaySm">
          {title}
        </UiText>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 4 }}>
          {complete ? <Icon color={colors.brand} name={CHECK} size={14} /> : null}
          <UiText tone={complete ? 'brand' : 'muted'} variant="caption" weight={600}>
            {countLabel}
          </UiText>
        </View>
        <Icon color={colors.inkMuted} name={open ? UP : DOWN} size={18} />
      </Pressable>
      {open ? children : null}
    </V2Card>
  );
}
