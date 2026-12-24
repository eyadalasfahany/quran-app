/**
 * Quiz rooms and «تحدَّ صديقك» (docs/plans/quiz-rooms-contract.md, the contract). The server sends snake_case JSON;
 * the app works with these camelCase types, and `parse.ts` is the only place that reads the wire format.
 * Times are Unix milliseconds on the server's clock (`server-clock.ts`).
 */

export const ROOM_ICONS = [
  'crescent',
  'star',
  'lantern',
  'palm',
  'compass',
  'sun',
  'minaret',
  'pen',
  'mountain',
  'wave',
] as const;
export type RoomIcon = (typeof ROOM_ICONS)[number];

export function isRoomIcon(value: string): value is RoomIcon {
  return (ROOM_ICONS as readonly string[]).includes(value);
}

export type RoomVisibility = 'private' | 'public';
export type RoomStatus = 'lobby' | 'question' | 'reveal' | 'finished';
export type RoomMode = 'timed' | 'fastest';
export type RoomTeam = 'green' | 'gold';
export type RoomDifficulty = 'mixed' | 'easy' | 'medium' | 'hard';
export type RoomSeconds = 10 | 15 | 20 | 30;
export type RoomQuestionCount = 5 | 10 | 20;

export type RoomOptions = {
  mode: RoomMode;
  teams: boolean;
  seconds: RoomSeconds;
  questionCount: RoomQuestionCount;
  memberLimit: number;
  categories: string[];
  difficulty: RoomDifficulty;
};

export type RoomMember = {
  seat: number;
  icon: RoomIcon;
  name: string | null;
  team: RoomTeam | null;
  ready: boolean;
  online: boolean;
  score: number;
  answerMs: number;
};

export type RoomQuestionOption = {
  position: number;
  text: string;
};

export type RoomQuestion = {
  key: string;
  categorySlug: string;
  categoryName: string;
  difficulty: number;
  text: string;
  options: RoomQuestionOption[];
};

export type RevealAnswer = {
  seat: number;
  position: number | null;
  correct: boolean;
  scored: boolean;
  answerMs: number | null;
};

export type Reveal = {
  rightPosition: number;
  answers: RevealAnswer[];
};

/** A question of a finished game, with everyone's answers to it («إجابات الجميع»). */
export type PlayedQuestion = {
  questionIndex: number;
  question: RoomQuestion;
  reveal: Reveal;
};

export type GameAnswers = {
  gameNumber: number;
  questions: PlayedQuestion[];
};

export type RoomGame = {
  number: number;
  questionIndex: number;
  questionCount: number;
  startsAtMs: number;
  closesAtMs: number;
  nextAtMs: number | null;
  question: RoomQuestion;
  answeredSeats: number[];
  reveal: Reveal | null;
};

export type RankRow = {
  rank: number;
  seat: number;
  icon: RoomIcon;
  name: string | null;
  team: RoomTeam | null;
  score: number;
  answerMs: number;
};

export type TeamScore = {
  points: number;
  percent: number;
};

export type RoomResults = {
  ranking: RankRow[];
  winnerSeats: number[];
  winningTeam: RoomTeam | null;
  teamScores: { green: TeamScore; gold: TeamScore } | null;
};

export type Room = {
  id: string;
  seq: number;
  serverTimeMs: number;
  visibility: RoomVisibility;
  code: string | null;
  inviteKey: string;
  channel: string;
  status: RoomStatus;
  options: RoomOptions;
  hostSeat: number;
  members: RoomMember[];
  game: RoomGame | null;
  results: RoomResults | null;
};

/** My seat in a room, and my answer to the current question. `answerState` is about the last tap only. */
export type RoomView = {
  room: Room;
  me: {
    seat: number;
    answerPosition: number | null;
    /** Right or wrong for my answer to this question: known at once in `fastest`, null in `timed` until the reveal. */
    answerCorrect: boolean | null;
  };
  /** The socket server's public key (never its secret). */
  socketKey: string;
};

/** The answer to create or join: the view plus the secret token, which is returned only here. */
export type JoinedRoom = RoomView & {
  token: string;
};

export type RoomPreview = {
  id: string;
  visibility: RoomVisibility;
  host: { icon: RoomIcon; name: string | null };
  memberCount: number;
  memberLimit: number;
  takenIcons: RoomIcon[];
  state: 'open' | 'full' | 'playing';
  options: RoomOptions;
};

export type ChallengePreview = {
  id: string;
  host: { icon: RoomIcon; name: string | null };
  playerCount: number;
  playerLimit: number;
  questionCount: number;
  seconds: number;
  state: 'open' | 'full';
};

/** What the invite page and the code box get back: a room, or a challenge, never both. */
export type RoomPreviewResult =
  | { kind: 'room'; room: RoomPreview; challenge: null }
  | { kind: 'challenge'; room: null; challenge: ChallengePreview };

export type ChallengeQuestion = {
  key: string;
  categorySlug: string;
  categoryName: string;
  difficulty: number;
  text: string;
  options: RoomQuestionOption[];
};

export type ChallengeReveal = {
  rightPosition: number;
  position: number | null;
  correct: boolean;
};

export type ChallengeAttemptStatus = 'ready' | 'question' | 'reveal' | 'finished';

export type ChallengeAttempt = {
  /** My seat, as the ranking has it. */
  seat: number;
  status: ChallengeAttemptStatus;
  score: number;
  answerMs: number;
  questionIndex: number;
  startsAtMs: number;
  closesAtMs: number;
  question: ChallengeQuestion | null;
  reveal: ChallengeReveal | null;
};

export type Challenge = {
  id: string;
  code: string;
  inviteKey: string;
  host: { icon: RoomIcon; name: string | null };
  playerCount: number;
  playerLimit: number;
  questionCount: number;
  seconds: number;
  expiresAtMs: number;
};

/** A challenge attempt as the server returns it. `token` only comes back from create and join. */
export type ChallengeAttemptView = {
  token: string | null;
  serverTimeMs: number;
  challenge: Challenge;
  attempt: ChallengeAttempt;
  ranking: RankRow[] | null;
};

export const ROOM_ERROR_CODES = [
  'quiz_room_not_found',
  'quiz_room_full',
  'quiz_room_playing',
  'quiz_room_removed',
  'quiz_room_member_required',
  'quiz_room_host_only',
  'quiz_room_not_ready',
  'quiz_room_wrong_state',
  'quiz_answer_closed',
  'quiz_rooms_busy',
  'quiz_challenge_not_found',
  'quiz_challenge_full',
  'too_many_requests',
] as const;
export type RoomErrorCode = (typeof ROOM_ERROR_CODES)[number];

/** What a caller sees when a request fails: a server code, no connection, or anything else. */
export type RoomFailure = RoomErrorCode | 'offline' | 'unknown';

/** One event on the room's channel. Parsed by `parseRoomEvent`; an unknown or malformed event is null. */
export type RoomEvent =
  | { kind: 'room'; room: Room }
  | { kind: 'answered'; gameNumber: number; questionIndex: number; seats: number[] }
  | { kind: 'moved' }
  | { kind: 'closed'; reason: 'host' | 'idle' | 'empty' };
