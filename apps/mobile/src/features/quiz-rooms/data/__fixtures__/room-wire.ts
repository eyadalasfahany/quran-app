/**
 * Wire-format fixtures (snake_case, as the server sends them). Text is a placeholder: «نص تجريبي — ليس ذكرًا»,
 * never a Quran, hadith or dhikr text.
 */

export const ICON_ORDER = ['crescent', 'star', 'lantern', 'palm', 'compass', 'sun', 'minaret', 'pen', 'mountain', 'wave'];
export const START_MS = 1_000_000;

export const OPTIONS_WIRE = {
  mode: 'timed',
  teams: false,
  seconds: 10,
  question_count: 5,
  member_limit: 10,
  categories: [],
  difficulty: 'mixed',
};

export function memberWire(seat: number, extra: Record<string, unknown> = {}) {
  return {
    seat,
    icon: ICON_ORDER[seat - 1],
    name: null,
    team: null,
    ready: false,
    online: true,
    score: 0,
    answer_ms: 0,
    ...extra,
  };
}

export function questionWire(index: number) {
  return {
    key: `fixture-q-${index}`,
    category_slug: 'fixture-category',
    category_name: 'فئة تجريبية',
    difficulty: 1,
    text: `نص تجريبي ${index + 1} — ليس ذكرًا`,
    options: [
      { position: 0, text: 'FIXTURE option 0' },
      { position: 1, text: 'FIXTURE option 1' },
      { position: 2, text: 'FIXTURE option 2' },
    ],
  };
}

export function gameWire(number: number, index: number, extra: Record<string, unknown> = {}) {
  return {
    number,
    question_index: index,
    question_count: 5,
    starts_at_ms: START_MS,
    closes_at_ms: START_MS + 11_000,
    next_at_ms: null,
    question: questionWire(index),
    answered_seats: [],
    reveal: null,
    ...extra,
  };
}

export function roomWire(extra: Record<string, unknown> = {}) {
  return {
    id: 'room-1',
    seq: 1,
    server_time_ms: START_MS,
    visibility: 'private',
    code: '482916',
    invite_key: 'a'.repeat(32),
    channel: 'presence-quiz-room.room-1.1',
    status: 'lobby',
    options: OPTIONS_WIRE,
    host_seat: 1,
    members: [memberWire(1), memberWire(2)],
    game: null,
    results: null,
    ...extra,
  };
}

export function viewWire(room: Record<string, unknown>, me: Record<string, unknown> = {}) {
  return { room, me: { seat: 1, answer_position: null, answer_correct: null, ...me }, socket_key: 'FIXTURE-socket-key' };
}

export function joinedWire(room: Record<string, unknown>, me: Record<string, unknown> = {}) {
  return { ...viewWire(room, me), token: 'FIXTURE-token-1' };
}

export function resultsWire(ranking: Record<string, unknown>[] = []) {
  return {
    ranking,
    winner_seats: ranking.length > 0 ? [ranking[0]?.seat] : [],
    winning_team: null,
    team_scores: null,
  };
}
