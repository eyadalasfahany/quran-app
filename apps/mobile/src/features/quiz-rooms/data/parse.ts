import type {
  Challenge,
  ChallengeAttempt,
  ChallengeAttemptStatus,
  ChallengeAttemptView,
  ChallengePreview,
  ChallengeReveal,
  GameAnswers,
  JoinedRoom,
  PlayedQuestion,
  RankRow,
  Reveal,
  RevealAnswer,
  Room,
  RoomEvent,
  RoomGame,
  RoomIcon,
  RoomMember,
  RoomMode,
  RoomOptions,
  RoomPreview,
  RoomPreviewResult,
  RoomQuestion,
  RoomResults,
  RoomStatus,
  RoomTeam,
  RoomView,
  RoomVisibility,
  RoomSeconds,
  RoomQuestionCount,
  RoomDifficulty,
  TeamScore,
} from './types';
import { ROOM_ICONS } from './types';

type Json = Record<string, unknown>;

function record(value: unknown): Json | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : null;
}

function list<T>(value: unknown, item: (entry: unknown) => T | null): T[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const out: T[] = [];
  for (const entry of value) {
    const parsed = item(entry);
    if (parsed === null) {
      return null;
    }
    out.push(parsed);
  }
  return out;
}

function integer(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) ? value : null;
}

function text(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function bool(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

/** A string or number that is one of the given values, or null. */
function oneOf<T extends string | number>(value: unknown, allowed: readonly T[]): T | null {
  return (typeof value === 'string' || typeof value === 'number') && (allowed as readonly unknown[]).includes(value) ? (value as T) : null;
}

/** A nullable field: null stays null, anything else must parse. Returns undefined when the parse fails. */
function nullable<T>(value: unknown, parse: (entry: unknown) => T | null): T | null | undefined {
  if (value === null || value === undefined) {
    return null;
  }
  const parsed = parse(value);
  return parsed === null ? undefined : parsed;
}

const icon = (value: unknown): RoomIcon | null => oneOf(value, ROOM_ICONS);
const team = (value: unknown): RoomTeam | null => oneOf(value, ['green', 'gold'] as const);
const seconds = (value: unknown): RoomSeconds | null => oneOf(value, [10, 15, 20, 30] as const);
const questionCount = (value: unknown): RoomQuestionCount | null => oneOf(value, [5, 10, 20] as const);
const mode = (value: unknown): RoomMode | null => oneOf(value, ['timed', 'fastest'] as const);
const difficulty = (value: unknown): RoomDifficulty | null => oneOf(value, ['mixed', 'easy', 'medium', 'hard'] as const);
const visibility = (value: unknown): RoomVisibility | null => oneOf(value, ['private', 'public'] as const);
const status = (value: unknown): RoomStatus | null => oneOf(value, ['lobby', 'question', 'reveal', 'finished'] as const);

/** Every field of the object is read here, so a missing or wrong one makes the whole thing null. */
function strictRecord<T>(value: unknown, build: (json: Json) => T | null): T | null {
  const json = record(value);
  return json === null ? null : build(json);
}

export function parseOptions(value: unknown): RoomOptions | null {
  return strictRecord(value, (json) => {
    const parsedMode = mode(json.mode);
    const teams = bool(json.teams);
    const parsedSeconds = seconds(json.seconds);
    const parsedCount = questionCount(json.question_count);
    const limit = integer(json.member_limit);
    const categories = list(json.categories, text);
    const parsedDifficulty = difficulty(json.difficulty);
    if (
      parsedMode === null ||
      teams === null ||
      parsedSeconds === null ||
      parsedCount === null ||
      limit === null ||
      categories === null ||
      parsedDifficulty === null
    ) {
      return null;
    }
    return {
      mode: parsedMode,
      teams,
      seconds: parsedSeconds,
      questionCount: parsedCount,
      memberLimit: limit,
      categories,
      difficulty: parsedDifficulty,
    };
  });
}

export function parseMember(value: unknown): RoomMember | null {
  return strictRecord(value, (json) => {
    const seat = integer(json.seat);
    const parsedIcon = icon(json.icon);
    const name = nullable(json.name, text);
    const parsedTeam = nullable(json.team, team);
    const ready = bool(json.ready);
    const online = bool(json.online);
    const score = integer(json.score);
    const answerMs = integer(json.answer_ms);
    if (
      seat === null ||
      parsedIcon === null ||
      name === undefined ||
      parsedTeam === undefined ||
      ready === null ||
      online === null ||
      score === null ||
      answerMs === null
    ) {
      return null;
    }
    return { seat, icon: parsedIcon, name, team: parsedTeam, ready, online, score, answerMs };
  });
}

function parseQuestionOption(value: unknown): { position: number; text: string } | null {
  return strictRecord(value, (json) => {
    const position = integer(json.position);
    const body = text(json.text);
    return position === null || body === null ? null : { position, text: body };
  });
}

export function parseRoomQuestion(value: unknown): RoomQuestion | null {
  return strictRecord(value, (json) => {
    const key = text(json.key);
    const slug = text(json.category_slug);
    const name = text(json.category_name);
    const level = integer(json.difficulty);
    const body = text(json.text);
    const options = list(json.options, parseQuestionOption);
    if (key === null || slug === null || name === null || level === null || body === null || options === null) {
      return null;
    }
    return { key, categorySlug: slug, categoryName: name, difficulty: level, text: body, options };
  });
}

function parseRevealAnswer(value: unknown): RevealAnswer | null {
  return strictRecord(value, (json) => {
    const seat = integer(json.seat);
    const position = nullable(json.position, integer);
    const correct = bool(json.correct);
    const scored = bool(json.scored);
    const answerMs = nullable(json.answer_ms, integer);
    if (seat === null || position === undefined || correct === null || scored === null || answerMs === undefined) {
      return null;
    }
    return { seat, position, correct, scored, answerMs };
  });
}

function parseReveal(value: unknown): Reveal | null {
  return strictRecord(value, (json) => {
    const rightPosition = integer(json.right_position);
    const answers = list(json.answers, parseRevealAnswer);
    return rightPosition === null || answers === null ? null : { rightPosition, answers };
  });
}

function parsePlayedQuestion(value: unknown): PlayedQuestion | null {
  return strictRecord(value, (json) => {
    const questionIndex = integer(json.question_index);
    const question = parseRoomQuestion(json.question);
    const reveal = parseReveal(json.reveal);
    return questionIndex === null || question === null || reveal === null ? null : { questionIndex, question, reveal };
  });
}

export function parseGameAnswers(value: unknown): GameAnswers | null {
  return strictRecord(value, (json) => {
    const gameNumber = integer(json.game_number);
    const questions = list(json.questions, parsePlayedQuestion);
    return gameNumber === null || questions === null ? null : { gameNumber, questions };
  });
}

function parseGame(value: unknown): RoomGame | null {
  return strictRecord(value, (json) => {
    const number = integer(json.number);
    const questionIndex = integer(json.question_index);
    const count = integer(json.question_count);
    const startsAt = integer(json.starts_at_ms);
    const closesAt = integer(json.closes_at_ms);
    const nextAt = nullable(json.next_at_ms, integer);
    const question = parseRoomQuestion(json.question);
    const answered = list(json.answered_seats, integer);
    const reveal = nullable(json.reveal, parseReveal);
    if (
      number === null ||
      questionIndex === null ||
      count === null ||
      startsAt === null ||
      closesAt === null ||
      nextAt === undefined ||
      question === null ||
      answered === null ||
      reveal === undefined
    ) {
      return null;
    }
    return {
      number,
      questionIndex,
      questionCount: count,
      startsAtMs: startsAt,
      closesAtMs: closesAt,
      nextAtMs: nextAt,
      question,
      answeredSeats: answered,
      reveal,
    };
  });
}

function parseRankRow(value: unknown): RankRow | null {
  return strictRecord(value, (json) => {
    const rank = integer(json.rank);
    const seat = integer(json.seat);
    const parsedIcon = icon(json.icon);
    const name = nullable(json.name, text);
    const parsedTeam = nullable(json.team, team);
    const score = integer(json.score);
    const answerMs = integer(json.answer_ms);
    if (rank === null || seat === null || parsedIcon === null || name === undefined || parsedTeam === undefined || score === null || answerMs === null) {
      return null;
    }
    return { rank, seat, icon: parsedIcon, name, team: parsedTeam, score, answerMs };
  });
}

function parseTeamScore(value: unknown): TeamScore | null {
  return strictRecord(value, (json) => {
    const points = integer(json.points);
    const percent = integer(json.percent);
    return points === null || percent === null ? null : { points, percent };
  });
}

export function parseResults(value: unknown): RoomResults | null {
  return strictRecord(value, (json) => {
    const ranking = list(json.ranking, parseRankRow);
    const winners = list(json.winner_seats, integer);
    const winningTeam = nullable(json.winning_team, team);
    const teamScores =
      json.team_scores === null || json.team_scores === undefined
        ? null
        : strictRecord(json.team_scores, (scores) => {
            const green = parseTeamScore(scores.green);
            const gold = parseTeamScore(scores.gold);
            return green === null || gold === null ? null : { green, gold };
          });
    if (ranking === null || winners === null || winningTeam === undefined || (teamScores === null && json.team_scores !== null && json.team_scores !== undefined)) {
      return null;
    }
    return { ranking, winnerSeats: winners, winningTeam, teamScores };
  });
}

export function parseRoom(value: unknown): Room | null {
  return strictRecord(value, (json) => {
    const id = text(json.id);
    const seq = integer(json.seq);
    const serverTime = integer(json.server_time_ms);
    const parsedVisibility = visibility(json.visibility);
    const code = nullable(json.code, text);
    const inviteKey = text(json.invite_key);
    const channel = text(json.channel);
    const parsedStatus = status(json.status);
    const options = parseOptions(json.options);
    const hostSeat = integer(json.host_seat);
    const members = list(json.members, parseMember);
    const game = nullable(json.game, parseGame);
    const results = nullable(json.results, parseResults);
    if (
      id === null ||
      seq === null ||
      serverTime === null ||
      parsedVisibility === null ||
      code === undefined ||
      inviteKey === null ||
      channel === null ||
      parsedStatus === null ||
      options === null ||
      hostSeat === null ||
      members === null ||
      game === undefined ||
      results === undefined
    ) {
      return null;
    }
    return {
      id,
      seq,
      serverTimeMs: serverTime,
      visibility: parsedVisibility,
      code,
      inviteKey,
      channel,
      status: parsedStatus,
      options,
      hostSeat,
      members,
      game,
      results,
    };
  });
}

export function parseRoomView(value: unknown): RoomView | null {
  return strictRecord(value, (json) => {
    const room = parseRoom(json.room);
    const me = strictRecord(json.me, (entry) => {
      const seat = integer(entry.seat);
      const answer = nullable(entry.answer_position, integer);
      const correct = nullable(entry.answer_correct, bool);
      return seat === null || answer === undefined || correct === undefined
        ? null
        : { seat, answerPosition: answer, answerCorrect: correct };
    });
    const socketKey = text(json.socket_key);
    return room === null || me === null || socketKey === null ? null : { room, me, socketKey };
  });
}

export function parseJoinedRoom(value: unknown): JoinedRoom | null {
  const view = parseRoomView(value);
  const token = strictRecord(value, (json) => text(json.token));
  return view === null || token === null ? null : { ...view, token };
}

export function parseRoomPreview(value: unknown): RoomPreview | null {
  return strictRecord(value, (json) => {
    const id = text(json.id);
    const parsedVisibility = visibility(json.visibility);
    const host = strictRecord(json.host, (entry) => {
      const parsedIcon = icon(entry.icon);
      const name = nullable(entry.name, text);
      return parsedIcon === null || name === undefined ? null : { icon: parsedIcon, name };
    });
    const memberCount = integer(json.member_count);
    const memberLimit = integer(json.member_limit);
    const taken = list(json.taken_icons, icon);
    const state = oneOf(json.state, ['open', 'full', 'playing'] as const);
    const options = parseOptions(json.options);
    if (id === null || parsedVisibility === null || host === null || memberCount === null || memberLimit === null || taken === null || state === null || options === null) {
      return null;
    }
    return { id, visibility: parsedVisibility, host, memberCount, memberLimit, takenIcons: taken, state, options };
  });
}

export function parseChallengePreview(value: unknown): ChallengePreview | null {
  return strictRecord(value, (json) => {
    const id = text(json.id);
    const host = strictRecord(json.host, (entry) => {
      const parsedIcon = icon(entry.icon);
      const name = nullable(entry.name, text);
      return parsedIcon === null || name === undefined ? null : { icon: parsedIcon, name };
    });
    const playerCount = integer(json.player_count);
    const playerLimit = integer(json.player_limit);
    const count = integer(json.question_count);
    const secs = integer(json.seconds);
    const state = oneOf(json.state, ['open', 'full'] as const);
    if (id === null || host === null || playerCount === null || playerLimit === null || count === null || secs === null || state === null) {
      return null;
    }
    return { id, host, playerCount, playerLimit, questionCount: count, seconds: secs, state };
  });
}

/** The answer to `POST /quiz/rooms/preview`: exactly one of a room or a challenge. */
export function parsePreviewResult(value: unknown): RoomPreviewResult | null {
  return strictRecord(value, (json) => {
    if (json.kind === 'room') {
      const room = parseRoomPreview(json.room);
      return room === null || json.challenge !== null ? null : { kind: 'room', room, challenge: null };
    }
    if (json.kind === 'challenge') {
      const challenge = parseChallengePreview(json.challenge);
      return challenge === null || json.room !== null ? null : { kind: 'challenge', room: null, challenge };
    }
    return null;
  });
}

/** A socket event on a room channel, or null when it is unknown or malformed. Never throws. */
export function parseRoomEvent(eventName: string, data: unknown): RoomEvent | null {
  try {
    switch (eventName) {
      case 'room': {
        const room = parseRoom(data);
        return room === null ? null : { kind: 'room', room };
      }
      case 'answered': {
        return strictRecord(data, (json) => {
          const gameNumber = integer(json.game_number);
          const questionIndex = integer(json.question_index);
          const seats = list(json.seats, integer);
          return gameNumber === null || questionIndex === null || seats === null
            ? null
            : { kind: 'answered', gameNumber, questionIndex, seats };
        });
      }
      case 'moved':
        return { kind: 'moved' };
      case 'closed': {
        return strictRecord(data, (json) => {
          const reason = oneOf(json.reason, ['host', 'idle', 'empty'] as const);
          return reason === null ? null : { kind: 'closed', reason };
        });
      }
      default:
        return null;
    }
  } catch {
    return null;
  }
}

function parseChallengeAttempt(value: unknown): ChallengeAttempt | null {
  return strictRecord(value, (json) => {
    const seat = integer(json.seat);
    const parsedStatus = oneOf<ChallengeAttemptStatus>(json.status, ['ready', 'question', 'reveal', 'finished'] as const);
    const score = integer(json.score);
    const answerMs = integer(json.answer_ms);
    const questionIndex = integer(json.question_index);
    const startsAt = integer(json.starts_at_ms);
    const closesAt = integer(json.closes_at_ms);
    const question = nullable(json.question, parseRoomQuestion);
    const reveal = nullable(json.reveal, (entry) =>
      strictRecord(entry, (item): ChallengeReveal | null => {
        const rightPosition = integer(item.right_position);
        const position = nullable(item.position, integer);
        const correct = bool(item.correct);
        return rightPosition === null || position === undefined || correct === null ? null : { rightPosition, position, correct };
      }),
    );
    if (seat === null || parsedStatus === null || score === null || answerMs === null || questionIndex === null || startsAt === null || closesAt === null || question === undefined || reveal === undefined) {
      return null;
    }
    return { seat, status: parsedStatus, score, answerMs, questionIndex, startsAtMs: startsAt, closesAtMs: closesAt, question, reveal };
  });
}

function parseChallenge(value: unknown): Challenge | null {
  return strictRecord(value, (json) => {
    const id = text(json.id);
    const code = text(json.code);
    const inviteKey = text(json.invite_key);
    const host = strictRecord(json.host, (entry) => {
      const parsedIcon = icon(entry.icon);
      const name = nullable(entry.name, text);
      return parsedIcon === null || name === undefined ? null : { icon: parsedIcon, name };
    });
    const playerCount = integer(json.player_count);
    const playerLimit = integer(json.player_limit);
    const count = integer(json.question_count);
    const secs = integer(json.seconds);
    const expiresAt = integer(json.expires_at_ms);
    if (id === null || code === null || inviteKey === null || host === null || playerCount === null || playerLimit === null || count === null || secs === null || expiresAt === null) {
      return null;
    }
    return { id, code, inviteKey, host, playerCount, playerLimit, questionCount: count, seconds: secs, expiresAtMs: expiresAt };
  });
}

export function parseChallengeAttemptView(value: unknown): ChallengeAttemptView | null {
  return strictRecord(value, (json) => {
    const token = nullable(json.token, text);
    const serverTime = integer(json.server_time_ms);
    const challenge = parseChallenge(json.challenge);
    const attempt = parseChallengeAttempt(json.attempt);
    const ranking = nullable(json.ranking, (entry) => list(entry, parseRankRow));
    if (token === undefined || serverTime === null || challenge === null || attempt === null || ranking === undefined) {
      return null;
    }
    return { token, serverTimeMs: serverTime, challenge, attempt, ranking };
  });
}
