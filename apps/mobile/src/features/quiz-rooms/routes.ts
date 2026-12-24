import type { Href } from 'expo-router';

/** The quiz room routes (docs/plans/quiz-rooms.md §4). The room and challenge screens read their state from the session. */
export const quizRoomHref = {
  hub: '/quiz/rooms',
  create: '/quiz/rooms/create',
  find: '/quiz/rooms/find',
  room: '/quiz/rooms/room',
  answers: '/quiz/rooms/answers',
  challenge: '/quiz/rooms/challenge',
} as const satisfies Record<string, Href>;

/** The challenge («تحدَّ صديقك») by its code or its invite key: the challenge screen joins it on open. */
export function quizRoomChallengeHref(by: { code: string } | { key: string }): Href {
  if ('code' in by) {
    return `/quiz/rooms/challenge?code=${encodeURIComponent(by.code)}` as Href;
  }
  return `/quiz/rooms/challenge?key=${encodeURIComponent(by.key)}` as Href;
}

/** The join route takes exactly one of a 6-digit code, a room id, or an invite key (`?key=` from a link). */
export function quizRoomJoinHref(by: { code: string } | { roomId: string } | { key: string }): Href {
  if ('code' in by) {
    return `/quiz/rooms/join?code=${encodeURIComponent(by.code)}` as Href;
  }
  if ('roomId' in by) {
    return `/quiz/rooms/join?roomId=${encodeURIComponent(by.roomId)}` as Href;
  }
  return `/quiz/rooms/join?key=${encodeURIComponent(by.key)}` as Href;
}
