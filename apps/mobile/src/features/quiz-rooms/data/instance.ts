import { createSocketClient, realtimeOrigin, type SocketClient } from '@/core/realtime';
import type { ChannelAuth } from '@/core/realtime/socket-types';

import { createChallengeSession, type ChallengeSession } from './challenge-session';
import { createRightAnswerSaver } from './right-answers';
import { createRoomSession, type RoomSession } from './room-session';

const rightAnswers = createRightAnswerSaver();

let current: RoomSession | null = null;

/** The app's room session, made on first use. Nothing runs (no timer, socket or listener) until a room is joined. */
export function getRoomSession(): RoomSession {
  if (current === null) {
    current = createRoomSession({
      createSocket: (authorize: (socketId: string, channel: string) => Promise<ChannelAuth>, appKey: string): SocketClient =>
        createSocketClient({ url: realtimeOrigin(), appKey, authorize }),
    });
    rightAnswers.watchRoom(current.store);
  }
  return current;
}

/** Replaces the app's session. Tests use it; passing null makes the next `getRoomSession()` build a new one. */
export function setRoomSession(session: RoomSession | null): void {
  current?.dispose();
  current = session;
}

let currentChallenge: ChallengeSession | null = null;

/** The app's challenge session, made on first use. */
export function getChallengeSession(): ChallengeSession {
  if (currentChallenge === null) {
    currentChallenge = createChallengeSession();
    rightAnswers.watchChallenge(currentChallenge.store);
  }
  return currentChallenge;
}

/** Replaces the app's challenge session, like `setRoomSession`. */
export function setChallengeSession(session: ChallengeSession | null): void {
  currentChallenge?.dispose();
  currentChallenge = session;
}
