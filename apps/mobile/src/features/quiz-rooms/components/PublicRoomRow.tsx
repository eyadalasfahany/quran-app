import { useTranslation } from 'react-i18next';

import { useLocale, formatNumber } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';
import { V2ListRow } from '@/shared/ui/V2ListRow';

import { MemberAvatar } from './MemberAvatar';
import { optionsLine } from '../copy/options-line';

import type { RoomPublicRowView } from './types';

/**
 * One public room in the list («غرفة الشمس», its game's line, «٦ من ١٠»). Pressing it joins with no code. The names on it
 * are icon names only, because strangers see each other (plan §2).
 */
export function PublicRoomRow({
  room,
  onPress,
  testID = 'public-room-row',
}: {
  room: RoomPublicRowView;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { colors } = useTheme();
  const count = `${formatNumber(room.memberCount, locale)} ${t('quizRooms.of')} ${formatNumber(room.memberLimit, locale)}`;

  return (
    <V2ListRow
      chevron
      leading={<MemberAvatar icon={room.icon} size={44} />}
      onPress={onPress}
      subtitle={optionsLine(room.options, t, locale)}
      testID={testID}
      title={room.title}
      status={count}
      trailing={
        <UiText style={{ color: colors.inkMuted, fontSize: 13 }} variant="caption">
          {count}
        </UiText>
      }
    />
  );
}
