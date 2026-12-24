import { View, Pressable } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import { spokenList } from '../copy/spoken';
import { useAvatarSize } from '../hooks/useAvatarSize';
import { MemberAvatar } from './MemberAvatar';
import type { RoomIconName } from './types';

export type IconPickerItem = {
  icon: RoomIconName;
  /** The icon's name in the app's language. */
  label: string;
  /** Set when another member has the icon: the reason, spoken and shown (the frame's «محجوزة»). */
  takenLabel?: string;
};

const TAKEN_OPACITY = 0.35;

/**
 * The ten member icons as radio buttons, five to a row (frame QuizRoomJoin). A free icon is pressable; a taken one is dimmed,
 * disabled and says why («الهلال، محجوزة»). The chosen icon carries the brand ring. Each option is 44 pt or more.
 */
export function IconPicker({
  items,
  value,
  onChange,
  label,
  testID = 'icon-picker',
}: {
  items: readonly IconPickerItem[];
  value: RoomIconName | null;
  onChange: (icon: RoomIconName) => void;
  /** The group's name for a screen reader: «أيقونتك». */
  label: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  const locale = useLocale();
  const size = useAvatarSize();

  return (
    <View accessibilityLabel={label} accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }} testID={testID}>
      {items.map((item) => {
        const taken = item.takenLabel !== undefined;
        const selected = value === item.icon;
        const spoken = spokenList([item.label, item.takenLabel], locale);
        return (
          <View key={item.icon} style={{ alignItems: 'center', paddingHorizontal: 3, width: '20%' }}>
            <Pressable
              accessibilityLabel={spoken}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, disabled: taken }}
              disabled={taken}
              onPress={() => onChange(item.icon)}
              style={{ alignItems: 'center', gap: 6, minHeight: 44, opacity: taken ? TAKEN_OPACITY : 1 }}
              testID={`${testID}-${item.icon}`}
            >
              <MemberAvatar icon={item.icon} ready={selected} ring={selected} size={size} />
              <UiText align="center" numberOfLines={1} style={{ color: taken ? colors.inkMuted : colors.ink, fontSize: 12, maxWidth: '100%' }} variant="caption" weight={selected ? 600 : 400}>
                {item.label}
              </UiText>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
