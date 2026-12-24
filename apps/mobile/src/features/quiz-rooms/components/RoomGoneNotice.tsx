import { useTranslation } from 'react-i18next';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import { RoomActionButton } from './RoomActionButton';
import { RoomDoor } from './RoomDoor';
import { RoomPage } from './RoomPage';
import { RoomScene } from './RoomScene';

/** Why a room cannot be opened or is no longer there (plan §2 and the frames QuizRoomClosed and QuizRoomPlaying). */
export type RoomGoneReason = 'closed' | 'removed' | 'playing' | 'full' | 'notFound' | 'tooManyTries' | 'offline' | 'challengeEnded';

/**
 * The page that takes a room's place: closed, removed from it, a game under way, full, not found, too many wrong codes, or no
 * connection (frames QuizRoomClosed, QuizRoomPlaying): the door and the title in the arch, the words under it, and the buttons.
 * `primary` is the first thing to try, `secondary` the other. Copy is per reason, under `quizRooms.gone`.
 */
export function RoomGoneNotice({
  reason,
  primary,
  secondary,
  closeLabel,
  onClose,
  testID = 'room-gone-notice',
}: {
  reason: RoomGoneReason;
  primary: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void };
  closeLabel: string;
  onClose: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <RoomPage
      footer={
        <>
          <RoomActionButton label={primary.label} onPress={primary.onPress} testID={`${testID}-primary`} />
          {secondary ? <RoomActionButton label={secondary.label} onPress={secondary.onPress} testID={`${testID}-secondary`} tone="plain" /> : null}
        </>
      }
      scene={
        <RoomScene
          art={<RoomDoor testID={`${testID}-door`} />}
          closeLabel={closeLabel}
          gap={10}
          leading="back"
          onClose={onClose}
          testID={`${testID}-scene`}
          title={t(`quizRooms.gone.${reason}.title`)}
          titleSize={30}
          top={190}
        />
      }
      testID={testID}
    >
      <UiText accessibilityLiveRegion="polite" align="center" style={{ color: colors.inkMuted, fontSize: 15, lineHeight: 29, paddingHorizontal: 12 }} variant="body">
        {t(`quizRooms.gone.${reason}.body`)}
      </UiText>
    </RoomPage>
  );
}
