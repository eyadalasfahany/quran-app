import { apiDelete, apiError, apiGet, apiPatch, apiPost } from '@/core/api/client';

import { RoomError, toRoomError } from './room-error';
import {
  parseChallengeAttemptView,
  parseJoinedRoom,
  parseGameAnswers,
  parsePreviewResult,
  parseRoomPreview,
  parseRoomView,
} from './parse';
import type {
  ChallengeAttemptView,
  GameAnswers,
  JoinedRoom,
  RoomIcon,
  RoomOptions,
  RoomPreview,
  RoomPreviewResult,
  RoomView,
} from './types';

/** The header that carries the member's secret. It never travels in a URL. */
const TOKEN_HEADER = 'Quiz-Member-Token';

function memberHeaders(token: string): Record<string, string> {
  return { [TOKEN_HEADER]: token };
}

type Identity = { icon?: RoomIcon; name?: string; phoneId: string };

/** Exactly one of the three ways to name a room (the contract's `preview` and `join` bodies). */
export type RoomKey = { code: string } | { roomId: string } | { inviteKey: string };

/** The game cannot wait 15 s for a dead connection: these two give up early and are asked again. */
const ANSWER_TIMEOUT_MS = 3_000;
const ROOM_TIMEOUT_MS = 6_000;

/** Reads a response: a non-2xx answer throws its problem code, an unreadable body throws `unknown`. */
async function readJson<T>(request: Promise<Response>, parse: (body: unknown) => T | null): Promise<T> {
  let response: Response;
  try {
    response = await request;
  } catch (error) {
    throw toRoomError(error);
  }
  if (!response.ok) {
    throw toRoomError(await apiError(response));
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new RoomError('unknown');
  }
  const parsed = parse(body);
  if (parsed === null) {
    throw new RoomError('unknown');
  }
  return parsed;
}

/** For a request whose answer has no body (204). */
async function expectNoContent(request: Promise<Response>): Promise<void> {
  let response: Response;
  try {
    response = await request;
  } catch (error) {
    throw toRoomError(error);
  }
  if (!response.ok) {
    throw toRoomError(await apiError(response));
  }
}

function keyBody(key: RoomKey): Record<string, string> {
  if ('code' in key) {
    return { code: key.code };
  }
  if ('roomId' in key) {
    return { room_id: key.roomId };
  }
  return { invite_key: key.inviteKey };
}

/** The public rooms that can be joined now (`GET /quiz/rooms`). */
export async function listPublicRooms(signal?: AbortSignal): Promise<RoomPreview[]> {
  return readJson(apiGet('/quiz/rooms', { signal }), (body) => {
    const data = typeof body === 'object' && body !== null && 'data' in body ? (body as { data: unknown }).data : null;
    if (!Array.isArray(data)) {
      return null;
    }
    const rooms: RoomPreview[] = [];
    for (const entry of data) {
      const room = parseRoomPreview(entry);
      if (room === null) {
        return null;
      }
      rooms.push(room);
    }
    return rooms;
  });
}

/** Opens a room with a code, a room id or an invite key, or a challenge with a code or key. */
export async function previewRoom(key: RoomKey, phoneId?: string): Promise<RoomPreviewResult> {
  return readJson(
    apiPost('/quiz/rooms/preview', { ...keyBody(key), phone_id: phoneId }),
    parsePreviewResult,
  );
}

export async function createRoom(input: {
  visibility: 'private' | 'public';
  options: RoomOptions;
  icon?: RoomIcon;
  name?: string;
  phoneId: string;
}): Promise<JoinedRoom> {
  return readJson(
    apiPost('/quiz/rooms', {
      visibility: input.visibility,
      options: toWireOptions(input.options),
      icon: input.icon,
      name: input.name,
      phone_id: input.phoneId,
    }),
    parseJoinedRoom,
  );
}

export async function joinRoom(key: RoomKey, identity: Identity): Promise<JoinedRoom> {
  return readJson(
    apiPost('/quiz/rooms/join', { ...keyBody(key), ...identityBody(identity) }),
    parseJoinedRoom,
  );
}

export async function getRoom(roomId: string, token: string, signal?: AbortSignal): Promise<RoomView> {
  return readJson(
    apiGet('/quiz/rooms/{id}', { pathParams: { id: roomId }, headers: memberHeaders(token), signal, timeoutMs: ROOM_TIMEOUT_MS }),
    parseRoomView,
  );
}

/** The kept room as it is, from outside it: the server does not mark this phone as back in the room. */
export async function peekRoom(roomId: string, token: string): Promise<RoomView> {
  return readJson(
    apiGet('/quiz/rooms/{id}', { pathParams: { id: roomId }, query: { peek: '1' }, headers: memberHeaders(token), timeoutMs: ROOM_TIMEOUT_MS }),
    parseRoomView,
  );
}

/** Everyone's answers to every question, once the game is over. */
export async function getGameAnswers(roomId: string, token: string): Promise<GameAnswers> {
  return readJson(apiGet('/quiz/rooms/{id}/answers', { pathParams: { id: roomId }, headers: memberHeaders(token) }), parseGameAnswers);
}

/** Tells the server that the app went to the background: the others see this player as offline at once. */
export async function awayFromRoom(roomId: string, token: string): Promise<void> {
  return expectNoContent(apiPost('/quiz/rooms/{id}/away', undefined, { pathParams: { id: roomId }, headers: memberHeaders(token) }));
}

export async function updateOptions(roomId: string, token: string, options: RoomOptions): Promise<RoomView> {
  return readJson(
    apiPatch('/quiz/rooms/{id}', { options: toWireOptions(options) }, { pathParams: { id: roomId }, headers: memberHeaders(token) }),
    parseRoomView,
  );
}

export type MemberPatch = {
  icon?: RoomIcon;
  name?: string | null;
  team?: 'green' | 'gold' | null;
  ready?: boolean;
};

export async function updateMe(roomId: string, token: string, patch: MemberPatch): Promise<RoomView> {
  return readJson(
    apiPatch('/quiz/rooms/{id}/me', patch, { pathParams: { id: roomId }, headers: memberHeaders(token) }),
    parseRoomView,
  );
}

export async function startGame(roomId: string, token: string): Promise<RoomView> {
  return readJson(
    apiPost('/quiz/rooms/{id}/start', undefined, { pathParams: { id: roomId }, headers: memberHeaders(token) }),
    parseRoomView,
  );
}

export async function rematch(roomId: string, token: string): Promise<RoomView> {
  return readJson(
    apiPost('/quiz/rooms/{id}/rematch', undefined, { pathParams: { id: roomId }, headers: memberHeaders(token) }),
    parseRoomView,
  );
}

export type AnswerResult = { accepted: true; position: number; correct: boolean | null };

export async function answerRoom(
  roomId: string,
  token: string,
  answer: { gameNumber: number; questionIndex: number; position: number },
): Promise<AnswerResult> {
  return readJson(
    apiPost(
      '/quiz/rooms/{id}/answers',
      { game_number: answer.gameNumber, question_index: answer.questionIndex, position: answer.position },
      { pathParams: { id: roomId }, headers: memberHeaders(token), timeoutMs: ANSWER_TIMEOUT_MS },
    ),
    (body) => {
      if (typeof body !== 'object' || body === null) {
        return null;
      }
      const { accepted, position, correct } = body as { accepted?: unknown; position?: unknown; correct?: unknown };
      if (accepted !== true || typeof position !== 'number') {
        return null;
      }
      return { accepted: true, position, correct: typeof correct === 'boolean' ? correct : null };
    },
  );
}

export async function leaveRoom(roomId: string, token: string): Promise<void> {
  return expectNoContent(apiPost('/quiz/rooms/{id}/leave', undefined, { pathParams: { id: roomId }, headers: memberHeaders(token) }));
}

export async function removeMember(roomId: string, token: string, seat: number): Promise<RoomView> {
  return readJson(
    apiDelete('/quiz/rooms/{id}/members/{seat}', undefined, {
      pathParams: { id: roomId, seat: String(seat) },
      headers: memberHeaders(token),
    }),
    parseRoomView,
  );
}

export async function closeRoom(roomId: string, token: string): Promise<void> {
  return expectNoContent(apiDelete('/quiz/rooms/{id}', undefined, { pathParams: { id: roomId }, headers: memberHeaders(token) }));
}

/** Signs a private or presence channel for this socket (`POST /quiz/rooms/{id}/socket-auth`). */
export async function socketAuth(
  roomId: string,
  token: string,
  input: { socketId: string; channelName: string },
): Promise<{ auth: string; channelData?: string }> {
  return readJson(
    apiPost(
      '/quiz/rooms/{id}/socket-auth',
      { socket_id: input.socketId, channel_name: input.channelName },
      { pathParams: { id: roomId }, headers: memberHeaders(token) },
    ),
    (body) => {
      if (typeof body !== 'object' || body === null) {
        return null;
      }
      const { auth, channel_data: channelData } = body as { auth?: unknown; channel_data?: unknown };
      if (typeof auth !== 'string') {
        return null;
      }
      return typeof channelData === 'string' ? { auth, channelData } : { auth };
    },
  );
}

// ——— «تحدَّ صديقك» (challenges) ———

export async function createChallenge(identity: Identity): Promise<ChallengeAttemptView> {
  return readJson(apiPost('/quiz/challenges', identityBody(identity)), parseChallengeAttemptView);
}

export async function joinChallenge(key: { code: string } | { inviteKey: string }, identity: Identity): Promise<ChallengeAttemptView> {
  return readJson(
    apiPost('/quiz/challenges/join', { ...(('code' in key) ? { code: key.code } : { invite_key: key.inviteKey }), ...identityBody(identity) }),
    parseChallengeAttemptView,
  );
}

export async function getChallenge(challengeId: string, token: string, signal?: AbortSignal): Promise<ChallengeAttemptView> {
  return readJson(
    apiGet('/quiz/challenges/{id}', { pathParams: { id: challengeId }, headers: memberHeaders(token), signal }),
    parseChallengeAttemptView,
  );
}

export async function nextChallengeQuestion(challengeId: string, token: string): Promise<ChallengeAttemptView> {
  return readJson(
    apiPost('/quiz/challenges/{id}/next', undefined, { pathParams: { id: challengeId }, headers: memberHeaders(token) }),
    parseChallengeAttemptView,
  );
}

/** `position` null means the time ran out. */
export async function answerChallenge(
  challengeId: string,
  token: string,
  answer: { questionIndex: number; position: number | null },
): Promise<ChallengeAttemptView> {
  return readJson(
    apiPost(
      '/quiz/challenges/{id}/answers',
      { question_index: answer.questionIndex, position: answer.position },
      { pathParams: { id: challengeId }, headers: memberHeaders(token), timeoutMs: ANSWER_TIMEOUT_MS },
    ),
    parseChallengeAttemptView,
  );
}

function identityBody(identity: Identity): Record<string, string | undefined> {
  return { icon: identity.icon, name: identity.name, phone_id: identity.phoneId };
}

function toWireOptions(options: RoomOptions) {
  return {
    mode: options.mode,
    teams: options.teams,
    seconds: options.seconds,
    question_count: options.questionCount,
    member_limit: options.memberLimit,
    categories: options.categories,
    difficulty: options.difficulty,
  };
}
