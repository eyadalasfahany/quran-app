import { View } from 'react-native';

import { ModalSheet } from '@/features/reader/components/ModalSheet';
import { Button } from '@/shared/ui/Button';
import { SheetTitle } from '@/shared/ui/SheetTitle';

import { IconPicker, type IconPickerItem } from './IconPicker';
import { NameField } from './NameField';
import type { RoomIconName } from './types';

/**
 * The sheet for the icon and the name (the first time a phone makes or joins a room, and «اسمك وأيقونتك» in the lobby). The
 * `onDone` runs once the sheet has gone, so it may open a dialog or another screen. The icon is required; the name is optional and the room shows the icon's name when it is empty. `onDone` runs with the choice.
 */
export function IdentitySheet({
  visible,
  title,
  items,
  icon,
  name,
  iconLabel,
  nameLabel,
  namePlaceholder,
  nameHelper,
  doneLabel,
  onIconChange,
  onNameChange,
  onDone,
  onClose,
  onHidden,
  showName = true,
  busy = false,
  testID = 'identity-sheet',
}: {
  visible: boolean;
  title: string;
  items: readonly IconPickerItem[];
  icon: RoomIconName | null;
  name: string;
  iconLabel: string;
  nameLabel: string;
  namePlaceholder: string;
  nameHelper: string;
  doneLabel: string;
  onIconChange: (icon: RoomIconName) => void;
  onNameChange: (name: string) => void;
  onDone: () => void;
  onClose: () => void;
  /** The sheet has left the screen, however it was closed. */
  onHidden?: () => void;
  /** False in a public room, where only icon names show (plan §2). */
  showName?: boolean;
  busy?: boolean;
  testID?: string;
}) {
  return (
    <ModalSheet
      header={<SheetTitle testID={`${testID}-title`}>{title}</SheetTitle>}
      label={title}
      onClose={onClose}
      onHidden={onHidden}
      testID={testID}
      visible={visible}
    >
      {(sheet) => (
      <View style={{ gap: 18 }}>
        <IconPicker items={items} label={iconLabel} onChange={onIconChange} testID={`${testID}-icons`} value={icon} />
        {showName ? <NameField helper={nameHelper} label={nameLabel} onChangeText={onNameChange} placeholder={namePlaceholder} testID={`${testID}-name`} value={name} /> : null}
        <Button disabled={icon === null || busy} label={doneLabel} onPress={() => sheet.closeThen(onDone)} stretch testID={`${testID}-done`} variant="primary" />
      </View>
      )}
    </ModalSheet>
  );
}
