import type { RoomGoneReason } from '../components/RoomGoneNotice';

import type { ActionFailure } from './room-session';
import type { RoomFailure } from './types';

/**
 * The notice a failed join or room request shows, when the failure says the room is not there any more (or cannot be entered).
 * Null for a failure that the screen says inline, with a retry: the connection or a passing fault.
 */
export function goneReasonOf(failure: ActionFailure): RoomGoneReason | null {
  switch (failure) {
    case 'quiz_room_not_found':
    case 'quiz_challenge_not_found':
      return 'notFound';
    case 'quiz_room_full':
    case 'quiz_challenge_full':
      return 'full';
    case 'quiz_room_playing':
      return 'playing';
    case 'quiz_room_removed':
    case 'quiz_room_member_required':
      return 'removed';
    case 'too_many_requests':
      return 'tooManyTries';
    default:
      return null;
  }
}

/** The inline line for a failure the notice does not cover, in the copy's `quizRooms.error` keys. */
export type InlineFailureKey =
  | 'quizRooms.error.offline'
  | 'quizRooms.error.busy'
  | 'quizRooms.error.alreadyInRoom'
  | 'quizRooms.error.hostOnly'
  | 'quizRooms.error.notReady'
  | 'quizRooms.error.unknown';

export function inlineFailureKey(failure: RoomFailure | 'already-in-room'): InlineFailureKey {
  if (failure === 'offline') return 'quizRooms.error.offline';
  if (failure === 'quiz_rooms_busy') return 'quizRooms.error.busy';
  if (failure === 'already-in-room') return 'quizRooms.error.alreadyInRoom';
  if (failure === 'quiz_room_host_only') return 'quizRooms.error.hostOnly';
  if (failure === 'quiz_room_not_ready') return 'quizRooms.error.notReady';
  return 'quizRooms.error.unknown';
}
