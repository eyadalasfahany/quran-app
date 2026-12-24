import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';
import { V2Card } from '@/shared/ui/V2Card';
import { V2GroupTitle } from '@/shared/ui/V2GroupTitle';

import { IconPicker } from './IconPicker';
import { NameField } from './NameField';
import { ROOM_ICON_NAMES, type RoomIconName } from './types';

const CHECK = { ios: 'checkmark', android: 'check' } as const;

/**
 * Who I am in the room I am joining (frames QuizRoomJoin, QuizRoomJoinPublic): the code and the room it found, the ten icons
 * with the taken ones dimmed, and the optional name. A public room shows icon names only, so it says that in place of the name.
 */
export function JoinForm({
  code,
  found,
  isPublic,
  taken,
  icon,
  name,
  onIconChange,
  onNameChange,
  testID = 'join-form',
}: {
  code?: ReactNode;
  /** «غرفة عمر · ٢ من ١٠», under the code. */
  found?: string;
  isPublic: boolean;
  taken: readonly RoomIconName[];
  icon: RoomIconName;
  name: string;
  onIconChange: (icon: RoomIconName) => void;
  onNameChange: (name: string) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const iconName = (value: RoomIconName) => t(`quizRooms.icon.${value}`);
  const items = ROOM_ICON_NAMES.map((value) => ({ icon: value, label: iconName(value), takenLabel: taken.includes(value) ? t('quizRooms.identity.taken') : undefined }));

  return (
    <View style={{ gap: 12 }} testID={testID}>
      {code === undefined ? null : (
        <>
          <V2GroupTitle title={t('quizRooms.join.codeTitle')} tone="gold" />
          {code}
        </>
      )}
      {found === undefined ? null : (
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 6 }}>
          <Icon color={colors.brand} name={CHECK} size={16} />
          <UiText style={{ color: colors.brand, fontSize: 13 }} testID={`${testID}-found`} variant="caption">
            {found}
          </UiText>
        </View>
      )}
      <V2GroupTitle title={t('quizRooms.join.pickIcon')} tone="gold" />
      <V2Card>
        <IconPicker items={items} label={t('quizRooms.join.pickIcon')} onChange={onIconChange} testID={`${testID}-icons`} value={icon} />
      </V2Card>
      {isPublic ? (
        <V2Card style={{ gap: 6 }} testID={`${testID}-public`}>
          <UiText style={{ fontSize: 20 }} variant="displaySm">
            {t('quizRooms.join.publicName', { name: iconName(icon) })}
          </UiText>
          <UiText style={{ color: colors.inkMuted, fontSize: 13, lineHeight: 24 }} variant="caption">
            {t('quizRooms.join.publicLine')}
          </UiText>
        </V2Card>
      ) : (
        <>
          <V2GroupTitle title={t('quizRooms.identity.nameLabel')} tone="gold" />
          <NameField
            helper={t('quizRooms.identity.nameHelper', { name: iconName(icon) })}
            label={t('quizRooms.identity.nameLabel')}
            onChangeText={onNameChange}
            placeholder={iconName(icon)}
            testID={`${testID}-name`}
            value={name}
          />
        </>
      )}
    </View>
  );
}
