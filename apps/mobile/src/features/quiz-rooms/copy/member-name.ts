/**
 * The name a member is shown by everywhere in the room: the name they typed, or their icon's name when they typed none.
 * Only spaces count as empty, so a name of spaces is the icon's name (plan §2, «Members»).
 */
export function memberDisplayName(name: string | null, iconName: string): string {
  const typed = name?.trim() ?? '';
  return typed.length > 0 ? typed : iconName;
}
