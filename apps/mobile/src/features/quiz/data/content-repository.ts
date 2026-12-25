import type { SqlExecutor } from '@/core/db/sql-executor';

import { INSTALLED_QUIZZES } from './active-resource';
import { IMAN_KEY_PREFIX } from './source';
import type { QuizCategory, QuizDifficulty, QuizOption, QuizQuestion, QuizQuestionSummary } from './types';

/** `IN (…)` lists are split so a long list of keys stays under SQLite's parameter limit. */
const KEY_CHUNK = 500;

type QuestionRow = {
  key: string;
  categorySlug: string;
  categoryName: string;
  difficulty: number;
  text: string;
  verseKey: string | null;
  explanation: string | null;
  explanationSource: string | null;
};

type OptionRow = {
  questionKey: string;
  position: number;
  text: string;
  isRight: number;
};

/** Runs a read and returns `fallback` when the table or the pack is missing. Quiz reads never throw. */
function readOr<T>(fallback: T, read: () => T): T {
  try {
    return read();
  } catch {
    return fallback;
  }
}

/** True when an installed quiz pack has at least one question. A missing table reads as false. */
export function hasQuiz(db: SqlExecutor): boolean {
  return readOr(false, () => {
    return db.get<{ one: number }>(`SELECT 1 AS one FROM quiz_questions WHERE resource_id IN ${INSTALLED_QUIZZES} LIMIT 1`) !== undefined;
  });
}

/** The categories of the installed packs with their question counts. A slug two packs share is one category. */
function readCategories(db: SqlExecutor, onlyQuestions: string): QuizCategory[] {
  return readOr([], () =>
    db.all<QuizCategory>(
      `SELECT c.slug AS slug, MIN(c.name_ar) AS name,
              SUM((SELECT COUNT(*) FROM quiz_questions q WHERE q.resource_id = c.resource_id AND q.category_id = c.id${onlyQuestions})) AS total
       FROM quiz_categories c
       WHERE c.resource_id IN ${INSTALLED_QUIZZES}
       GROUP BY c.slug
       ORDER BY MIN(c.sort_order) ASC, c.slug ASC`,
    ).map((row) => ({ slug: row.slug, name: row.name, total: row.total })),
  );
}

export function quizCategories(db: SqlExecutor): QuizCategory[] {
  return readCategories(db, '');
}

/**
 * The categories the medals are counted from: Dorar's questions only, so the medals, their targets and the knowledge level
 * are the ones people already have (ADR 0155). A right answer from either bank counts towards them.
 */
export function quizMedalCategories(db: SqlExecutor): QuizCategory[] {
  return readCategories(db, ` AND q.question_key NOT LIKE '${IMAN_KEY_PREFIX}%'`).filter((category) => category.total > 0);
}

function toQuestion(row: QuestionRow, options: OptionRow[]): QuizQuestion {
  return {
    key: row.key,
    categorySlug: row.categorySlug,
    categoryName: row.categoryName,
    difficulty: row.difficulty as QuizDifficulty,
    text: row.text,
    options: options.map(
      (option): QuizOption => ({ position: option.position, text: option.text, isRight: option.isRight === 1 }),
    ),
    verseKey: row.verseKey,
    explanation: row.explanation,
    explanationSource: row.explanationSource,
  };
}

const QUESTION_SELECT = `SELECT q.question_key AS key, c.slug AS categorySlug, c.name_ar AS categoryName,
       q.difficulty AS difficulty, q.text AS text, q.verse_key AS verseKey,
       q.explanation AS explanation, q.explanation_source AS explanationSource
     FROM quiz_questions q
     JOIN quiz_categories c ON c.resource_id = q.resource_id AND c.id = q.category_id`;

/** The options of the given questions, read in one query per chunk. */
function optionsFor(db: SqlExecutor, keys: readonly string[]): Map<string, OptionRow[]> {
  const byKey = new Map<string, OptionRow[]>();
  for (let start = 0; start < keys.length; start += KEY_CHUNK) {
    const chunk = keys.slice(start, start + KEY_CHUNK);
    const marks = chunk.map(() => '?').join(', ');
    const rows = db.all<OptionRow>(
      `SELECT q.question_key AS questionKey, o.position AS position, o.text AS text, o.is_right AS isRight
       FROM quiz_options o
       JOIN quiz_questions q ON q.resource_id = o.resource_id AND q.id = o.question_id
       WHERE o.resource_id IN ${INSTALLED_QUIZZES} AND q.question_key IN (${marks})
       ORDER BY o.position ASC`,
      chunk,
    );
    for (const row of rows) {
      byKey.set(row.questionKey, [...(byKey.get(row.questionKey) ?? []), row]);
    }
  }
  return byKey;
}

/** One question with its options, or null when no pack holds the key. */
export function quizQuestion(db: SqlExecutor, key: string): QuizQuestion | null {
  return quizQuestionsByKeys(db, [key])[0] ?? null;
}

/** The questions for these keys, in the order of `keys`; keys no pack holds are left out. */
export function quizQuestionsByKeys(db: SqlExecutor, keys: readonly string[]): QuizQuestion[] {
  if (keys.length === 0) {
    return [];
  }
  return readOr([], () => {
    const found = new Map<string, QuizQuestion>();
    const unique = [...new Set(keys)];
    const options = optionsFor(db, unique);
    for (let start = 0; start < unique.length; start += KEY_CHUNK) {
      const chunk = unique.slice(start, start + KEY_CHUNK);
      const marks = chunk.map(() => '?').join(', ');
      const rows = db.all<QuestionRow>(`${QUESTION_SELECT} WHERE q.resource_id IN ${INSTALLED_QUIZZES} AND q.question_key IN (${marks})`, chunk);
      for (const row of rows) {
        found.set(row.key, toQuestion(row, options.get(row.key) ?? []));
      }
    }
    return unique.flatMap((key) => {
      const question = found.get(key);
      return question === undefined ? [] : [question];
    });
  });
}

/** Every question of the packs without its options, in id order: the list and the search read this. */
export function quizQuestionSummaries(db: SqlExecutor): QuizQuestionSummary[] {
  return readOr([], () => {
    return db
      .all<{ key: string; text: string; textSearch: string; categorySlug: string; categoryName: string; difficulty: number }>(
        `SELECT q.question_key AS key, q.text AS text, q.text_search AS textSearch,
                c.slug AS categorySlug, c.name_ar AS categoryName, q.difficulty AS difficulty
         FROM quiz_questions q
         JOIN quiz_categories c ON c.resource_id = q.resource_id AND c.id = q.category_id
         WHERE q.resource_id IN ${INSTALLED_QUIZZES}
         ORDER BY q.resource_id ASC, q.id ASC`,
      )
      .map((row) => ({ ...row, difficulty: row.difficulty as QuizDifficulty }));
  });
}
