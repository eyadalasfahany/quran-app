import * as Haptics from 'expo-haptics';
import { Pressable, View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, IconButton, type IconName, spokenComma, UiText, useContrastColors } from '@/shared/ui';

const CHECK: IconName = { ios: 'checkmark', android: 'check' };
const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };
const INFO: IconName = { ios: 'info.circle', android: 'info' };
const BOX = 26;

/**
 * One deed of the day (frame «Muhasaba»): a round box and its name, 48 pt tall, a hairline above it. `note` says where an
 * automatic tick came from. `action` opens the deed itself («اقرأ», «ابدأ») and is its own button beside the tick, and so is `about`.
 */
export function MuhasabaCheckRow({
  label,
  done,
  note,
  action,
  about,
  onChange,
  testID,
}: {
  label: string;
  done: boolean;
  note?: string;
  action?: { label: string; onPress: () => void };
  /** The «i» at the end of the row: what the deed means. */
  about?: { label: string; onPress: () => void };
  onChange: (done: boolean) => void;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const locale = useLocale();
  const strokeColor = useContrastColors().cardStroke;

  return (
    <View style={{ alignItems: 'center', borderTopColor: strokeColor, borderTopWidth: theme.stroke.hairline, flexDirection: 'row' }}>
      <Pressable
        accessibilityLabel={note ? [label, note].join(spokenComma(locale)) : label}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        onPress={() => {
          void Haptics.selectionAsync().catch(() => undefined);
          onChange(!done);
        }}
        style={({ pressed }) => [
          { alignItems: 'center', flex: 1, flexDirection: 'row', gap: theme.space[3], minHeight: 48, paddingHorizontal: theme.space[4], paddingVertical: 10 },
          pressed ? { opacity: theme.opacity.pressed } : null,
        ]}
        testID={testID}
      >
        <View
          style={{
            alignItems: 'center',
            backgroundColor: done ? colors.brand : 'transparent',
            borderColor: done ? colors.brand : colors.gold,
            borderRadius: BOX / 2,
            borderWidth: 1.5,
            height: BOX,
            justifyContent: 'center',
            width: BOX,
          }}
        >
          {done ? <Icon color={colors.onBrand} name={CHECK} size={15} /> : null}
        </View>
        <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
          <UiText variant="subhead" weight={500}>
            {label}
          </UiText>
          {note ? (
            <UiText tone="muted" variant="caption">
              {note}
            </UiText>
          ) : null}
        </View>
      </Pressable>
      {action ? (
        <Pressable
          accessibilityLabel={[action.label, label].join(' ')}
          accessibilityRole="button"
          onPress={action.onPress}
          style={({ pressed }) => [
            { alignItems: 'center', flexDirection: 'row', gap: 2, justifyContent: 'flex-end', minHeight: 48, minWidth: theme.size.touchTarget, paddingEnd: about ? theme.space[1] : theme.space[4], paddingStart: theme.space[2] },
            pressed ? { opacity: theme.opacity.pressed } : null,
          ]}
          testID={testID ? `${testID}-action` : undefined}
        >
          <UiText style={{ color: colors.goldInk }} variant="caption" weight={600}>
            {action.label}
          </UiText>
          <Icon color={colors.goldInk} mirrorInRtl name={CHEVRON} size={14} />
        </Pressable>
      ) : null}
      {about ? (
        <View style={{ paddingEnd: theme.space[1] }}>
          <IconButton icon={INFO} iconSize={18} label={about.label} onPress={about.onPress} testID={testID ? `${testID}-about` : undefined} tone="muted" />
        </View>
      ) : null}
    </View>
  );
}
