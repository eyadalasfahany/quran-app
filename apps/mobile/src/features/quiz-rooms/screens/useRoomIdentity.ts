import { ROOM_ICON_NAMES, type RoomIconName } from '../components/types';
import type { IconPickerItem } from '../components/IconPicker';
import { memberDisplayName } from '../copy/member-name';

/** The icons for a picker: each with its name in the app's language, and «محجوزة» when another member has it. */
export function iconItemsFor(
  iconName: (icon: RoomIconName) => string,
  takenLabel: string | null,
  taken: readonly RoomIconName[] = [],
): IconPickerItem[] {
  return ROOM_ICON_NAMES.map((icon) => ({
    icon,
    label: iconName(icon),
    takenLabel: taken.includes(icon) && takenLabel !== null ? takenLabel : undefined,
  }));
}

/** The name a member is shown by, for the sheets and the lobby (the typed name, or the icon's name). */
export function displayNameFor(name: string | null, icon: RoomIconName, iconName: (icon: RoomIconName) => string): string {
  return memberDisplayName(name, iconName(icon));
}
