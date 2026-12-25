import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { openAzkarContentDb } from '../../../../jest/azkar-test-db';
import { FIXTURE_RESOURCE_ID, defaultFixtureQuestions, fixtureQuestions, loadImanFixture, loadQuizFixture } from './__fixtures__/quiz-pack';
import { hasQuiz, quizCategories, quizMedalCategories, quizQuestion, quizQuestionSummaries, quizQuestionsByKeys } from './content-repository';

describe('quiz content repository', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;

  beforeEach(() => {
    const opened = openAzkarContentDb();
    database = opened.database;
    executor = opened.executor;
  });

  afterEach(() => {
    database.close();
  });

  it('reports no quiz until a question row exists', () => {
    expect(hasQuiz(executor)).toBe(false);
    loadQuizFixture(executor);
    expect(hasQuiz(executor)).toBe(true);
  });

  it('reads no categories, questions or summaries without the pack', () => {
    expect(quizCategories(executor)).toEqual([]);
    expect(quizQuestionSummaries(executor)).toEqual([]);
    expect(quizQuestion(executor, 'fixture/1/1')).toBeNull();
    expect(quizQuestionsByKeys(executor, ['fixture/1/1'])).toEqual([]);
  });

  it('reads no quiz without the tables at all', () => {
    database.exec('DROP TABLE quiz_options; DROP TABLE quiz_questions; DROP TABLE quiz_categories;');
    expect(hasQuiz(executor)).toBe(false);
    expect(quizCategories(executor)).toEqual([]);
    expect(quizQuestionSummaries(executor)).toEqual([]);
    expect(quizQuestion(executor, 'fixture/1/1')).toBeNull();
  });

  it('counts the questions of each category, in the pack order', () => {
    loadQuizFixture(executor, defaultFixtureQuestions());
    expect(quizCategories(executor)).toEqual([
      { slug: 'fixture-alpha', name: 'فئة تجريبية ١', total: 13 },
      { slug: 'fixture-beta', name: 'فئة تجريبية ٢', total: 12 },
    ]);
  });

  it('reads one question with its options, right one marked, and its explanation fields', () => {
    loadQuizFixture(executor, [
      ...fixtureQuestions(1, 1, 1),
      { id: 2, key: 'fixture/2/2', category: 2, difficulty: 2, rightPosition: 2, verseKey: '1:1', explanation: null },
    ]);

    const question = quizQuestion(executor, 'fixture/2/2');
    expect(question).toEqual({
      key: 'fixture/2/2',
      categorySlug: 'fixture-beta',
      categoryName: 'فئة تجريبية ٢',
      difficulty: 2,
      text: 'سؤال تجريبي 2',
      options: [
        { position: 0, text: 'خيار تجريبي 2-0', isRight: false },
        { position: 1, text: 'خيار تجريبي 2-1', isRight: false },
        { position: 2, text: 'خيار تجريبي 2-2', isRight: true },
      ],
      verseKey: '1:1',
      explanation: null,
      explanationSource: null,
    });
  });

  it('reads questions by keys in the order given, leaves out unknown keys, and keeps duplicates out', () => {
    loadQuizFixture(executor, defaultFixtureQuestions());

    const found = quizQuestionsByKeys(executor, ['fixture/3/21', 'fixture/unknown/0', 'fixture/1/1', 'fixture/3/21']);
    expect(found.map((question) => question.key)).toEqual(['fixture/3/21', 'fixture/1/1']);
    expect(found.every((question) => question.options.length === 3)).toBe(true);
  });

  it('reads many keys in chunks without a parameter limit error', () => {
    const many = fixtureQuestions(1, 1200, 1);
    loadQuizFixture(executor, many);

    const found = quizQuestionsByKeys(
      executor,
      many.map((question) => question.key),
    );
    expect(found).toHaveLength(1200);
  });

  it('lists summaries in id order, with no options', () => {
    loadQuizFixture(executor, defaultFixtureQuestions());

    const summaries = quizQuestionSummaries(executor);
    expect(summaries).toHaveLength(25);
    expect(summaries[0]).toEqual({
      key: 'fixture/1/1',
      text: 'سؤال تجريبي 1',
      textSearch: 'سؤال تجريبي 1',
      categorySlug: 'fixture-alpha',
      categoryName: 'فئة تجريبية ١',
      difficulty: 1,
    });
    expect(summaries.map((summary) => summary.key)).toEqual(defaultFixtureQuestions().map((question) => question.key));
  });

  it('reads only the installed quiz pack when another resource holds questions', () => {
    loadQuizFixture(executor);
    executor.run(
      `INSERT INTO quiz_questions (resource_id, id, question_key, category_id, difficulty, text, text_search) VALUES (901, 999, 'other/1/1', 1, 1, 'x', 'x')`,
    );
    expect(quizQuestionSummaries(executor)).toHaveLength(25);
    expect(quizQuestion(executor, 'other/1/1')).toBeNull();
    expect(FIXTURE_RESOURCE_ID).toBe(900);
  });

  it('reads both banks together, joins the category they share, and keeps each question its own options', () => {
    loadQuizFixture(executor);
    loadImanFixture(executor);
    expect(quizCategories(executor)).toEqual([
      { slug: 'fixture-alpha', name: 'فئة تجريبية ١', total: 13 },
      { slug: 'fixture-beta', name: 'فئة تجريبية ٢', total: 18 },
      { slug: 'fixture-gamma', name: 'فئة تجريبية ٣', total: 6 },
    ]);
    expect(quizQuestionSummaries(executor)).toHaveLength(37);
    const [first, second] = quizQuestionsByKeys(executor, ['fixture/1/1', 'iman/fixture-beta/1']);
    expect(first?.options).toHaveLength(3);
    expect(second?.options.map((option) => option.isRight)).toEqual([false, false, false, true]);
  });

  it('counts the medals from the first bank only, so nobody’s medals change', () => {
    loadQuizFixture(executor);
    const before = quizMedalCategories(executor);
    loadImanFixture(executor);
    expect(quizMedalCategories(executor)).toEqual(before);
    expect(before).toEqual(quizCategories(executor).slice(0, 2).map((category, index) => ({ ...category, total: [13, 12][index] })));
  });
});
