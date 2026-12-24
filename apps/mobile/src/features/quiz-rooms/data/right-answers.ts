import type { StoreApi } from 'zustand/vanilla';

import { GAME_ANSWER_ID, recordAnswerOnce } from '@/features/quiz/data/answers-repository';

import type { ChallengeSessionState } from './challenge-session';
import type { RoomSessionState } from './room-session';
import type { Reveal, RoomQuestion } from './types';

type Save = typeof recordAnswerOnce;

/**
 * Saves the player's own right answers in a room or a challenge to «إجاباتي السابقة», (developer, 24 Dec 2026). They
 * earn no medals (ADR 0152). Only the right ones: a wrong answer against the clock is
 * not a wrong answer in the person's record. Each is written once, by a fixed id, when the question is revealed; a reveal
 * this phone missed is made up from «إجابات الجميع».
 */
export function createRightAnswerSaver(save: Save = recordAnswerOnce) {
  const seen = new Set<string>();

  function keep(id: string, question: RoomQuestion, chosen: number): void {
    if (seen.has(id)) {
      return;
    }
    seen.add(id);
    try {
      save({ id, questionKey: question.key, category: question.categorySlug, climbId: null, chosen, correct: true });
    } catch (error) {
      // Saving is a courtesy: it never stops a game.
      console.warn('A right answer was not saved.', error);
    }
  }

  function keepMine(id: string, seat: number, question: RoomQuestion, reveal: Reveal): void {
    const mine = reveal.answers.find((row) => row.seat === seat);
    if (mine?.correct === true && mine.position !== null) {
      keep(id, question, mine.position);
    }
  }

  function onRoom({ room, me, gameAnswers }: Pick<RoomSessionState, 'room' | 'me' | 'gameAnswers'>): void {
    const game = room?.game;
    if (room === null || me === null || !game) {
      return;
    }
    if (game.reveal !== null) {
      keepMine(`${GAME_ANSWER_ID.room}${room.id}:${game.number}:${game.questionIndex}`, me.seat, game.question, game.reveal);
    }
    if (gameAnswers !== null && gameAnswers.gameNumber === game.number) {
      for (const played of gameAnswers.questions) {
        keepMine(`${GAME_ANSWER_ID.room}${room.id}:${game.number}:${played.questionIndex}`, me.seat, played.question, played.reveal);
      }
    }
  }

  function onChallenge({ view }: Pick<ChallengeSessionState, 'view'>): void {
    const attempt = view?.attempt;
    if (!view || !attempt || attempt.question === null || attempt.reveal === null) {
      return;
    }
    if (attempt.reveal.correct && attempt.reveal.position !== null) {
      keep(`${GAME_ANSWER_ID.challenge}${view.challenge.id}:${attempt.questionIndex}`, attempt.question, attempt.reveal.position);
    }
  }

  return {
    watchRoom: (store: StoreApi<RoomSessionState>) => store.subscribe(onRoom),
    watchChallenge: (store: StoreApi<ChallengeSessionState>) => store.subscribe(onChallenge),
  };
}
