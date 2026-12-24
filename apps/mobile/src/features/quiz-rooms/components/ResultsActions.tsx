import { useTranslation } from 'react-i18next';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import { RoomActionButton } from './RoomActionButton';
import { RoomErrorText } from './RoomErrorText';

/**
 * The buttons after a game (frames QuizRoomResults, QuizRoomResultsTeams, QuizRoomWinner): the host plays again or closes the
 * room; the others read who may start another round, and can leave. Once the room is closed only «غادر» is left.
 */
export function ResultsActions({
  isHost,
  closed,
  hostName,
  busy = false,
  error,
  onRematch,
  onCloseRoom,
  onLeave,
  testID = 'results-actions',
}: {
  isHost: boolean;
  /** The room is gone: these are its last results. */
  closed: boolean;
  hostName: string;
  busy?: boolean;
  /** A failed request, said above the buttons. */
  error?: string;
  onRematch: () => void;
  onCloseRoom: () => void;
  onLeave: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  if (isHost && !closed) {
    return (
      <>
        {error === undefined ? null : <RoomErrorText testID={`${testID}-error`} text={error} />}
        <RoomActionButton disabled={busy} label={t('quizRooms.actions.rematch')} onPress={onRematch} testID={`${testID}-rematch`} />
        <RoomActionButton label={t('quizRooms.actions.closeRoom')} onPress={onCloseRoom} testID={`${testID}-close-room`} tone="plain" />
      </>
    );
  }
  return (
    <>
      <UiText accessibilityLiveRegion="polite" align="center" style={{ color: colors.inkMuted, fontSize: 14 }} testID={`${testID}-note`} variant="caption">
        {closed ? t('quizRooms.room.closed') : t('quizRooms.room.waitingNext', { name: hostName })}
      </UiText>
      <RoomActionButton label={t('quizRooms.actions.leave')} onPress={onLeave} testID={`${testID}-leave`} tone="plain" />
    </>
  );
}
