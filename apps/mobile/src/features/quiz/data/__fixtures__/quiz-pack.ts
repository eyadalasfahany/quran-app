import type { SqlExecutor } from '@/core/db/sql-executor';

import type { QuizDifficulty } from '../types';

/**
 * A placeholder quiz pack for tests. No real question or option text: every string is marked «تجريبي» (fixture).
 * Each question has three options; option `rightPosition` is the right one.
 */
export const FIXTURE_RESOURCE_ID = 900;

export const FIXTURE_CATEGORIES = [
  { id: 1, slug: 'fixture-alpha', nameAr: 'فئة تجريبية ١', sortOrder: 1 },
  { id: 2, slug: 'fixture-beta', nameAr: 'فئة تجريبية ٢', sortOrder: 2 },
] as const;

export type FixtureQuestion = {
  id: number;
  key: string;
  category: 1 | 2;
  difficulty: QuizDifficulty;
  rightPosition?: number;
  verseKey?: string | null;
  explanation?: string | null;
  explanationSource?: string | null;
};

/** `count` questions of one difficulty, keys `fixture/<difficulty>/<n>`, alternating the two categories. */
export function fixtureQuestions(difficulty: QuizDifficulty, count: number, firstId = 1): FixtureQuestion[] {
  return Array.from({ length: count }, (_, index) => {
    const id = firstId + index;
    return {
      id,
      key: `fixture/${difficulty}/${id}`,
      category: index % 2 === 0 ? 1 : 2,
      difficulty,
    };
  });
}

/** Ten easy, ten medium and five hard placeholder questions (25 in all). */
export function defaultFixtureQuestions(): FixtureQuestion[] {
  return [...fixtureQuestions(1, 10, 1), ...fixtureQuestions(2, 10, 11), ...fixtureQuestions(3, 5, 21)];
}

/** Writes the installed-resource row and the quiz tables for `questions` into a content.db with the quiz migrations applied. */
export function loadQuizFixture(executor: SqlExecutor, questions: readonly FixtureQuestion[] = defaultFixtureQuestions()): void {
  executor.run(
    `INSERT INTO installed_resources (resource_id, "group", version, sha256, last_checked_at) VALUES (?, 'quiz', 1, 'fixture', 0)`,
    [FIXTURE_RESOURCE_ID],
  );
  for (const category of FIXTURE_CATEGORIES) {
    executor.run(
      `INSERT INTO quiz_categories (resource_id, id, slug, name_ar, sort_order) VALUES (?, ?, ?, ?, ?)`,
      [FIXTURE_RESOURCE_ID, category.id, category.slug, category.nameAr, category.sortOrder],
    );
  }
  let optionId = 1;
  for (const question of questions) {
    const text = `سؤال تجريبي ${question.id}`;
    executor.run(
      `INSERT INTO quiz_questions (resource_id, id, question_key, category_id, difficulty, text, text_search, verse_key, explanation, explanation_source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        FIXTURE_RESOURCE_ID,
        question.id,
        question.key,
        question.category,
        question.difficulty,
        text,
        text,
        question.verseKey ?? null,
        question.explanation ?? null,
        question.explanationSource ?? null,
      ],
    );
    for (let position = 0; position < 3; position += 1) {
      executor.run(
        `INSERT INTO quiz_options (resource_id, id, question_id, position, text, is_right) VALUES (?, ?, ?, ?, ?, ?)`,
        [
          FIXTURE_RESOURCE_ID,
          optionId,
          question.id,
          position,
          `خيار تجريبي ${question.id}-${position}`,
          position === (question.rightPosition ?? 0) ? 1 : 0,
        ],
      );
      optionId += 1;
    }
  }
}
