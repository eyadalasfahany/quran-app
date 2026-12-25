/** The bank a question comes from, read from its key: the second bank's keys start with `iman/` (ADR 0155). */
export type QuizSource = 'dorar' | 'iman';

export const IMAN_KEY_PREFIX = 'iman/';

export const QUIZ_SOURCE_URL: Record<QuizSource, string> = {
  dorar: 'https://dorar.net',
  iman: 'https://ramyelshabory.github.io/islamic-quiz-game/',
};

export function quizSourceOf(questionKey: string): QuizSource {
  return questionKey.startsWith(IMAN_KEY_PREFIX) ? 'iman' : 'dorar';
}
