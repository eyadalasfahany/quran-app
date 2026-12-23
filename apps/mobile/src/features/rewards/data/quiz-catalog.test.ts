import { buildCatalog, catalogFor } from './catalog';
import { groupOfFamily } from '../badge-groups';
import { BADGE_TIERS, type BadgeDef, type BadgeTier, type ContentFacts } from './catalog-types';
import { ruleValue } from './rules';
import { emptySnapshot, fixtureContentFacts, fixtureQuizCategories } from './__fixtures__/rewards-fixtures';
import { BADGE_GROUPS } from '../state/contract';
import { EMPTY_QUIZ_TOTALS, type QuizTotals } from '@/features/quiz/data/types';

const withQuiz = (categories = 10): ContentFacts => ({ ...fixtureContentFacts(), quizCategories: fixtureQuizCategories(categories) });
const quizOf = (defs: readonly BadgeDef[]) => defs.filter((def) => def.id.startsWith('quiz.'));

describe('quiz medals in the catalog (ADR 0140)', () => {
  it('adds no quiz medal without the pack installed', () => {
    expect(quizOf(buildCatalog(fixtureContentFacts()))).toEqual([]);
    expect(buildCatalog(fixtureContentFacts())).toHaveLength(350);
  });

  it('adds exactly 60 quiz medals with ten categories, 410 in all', () => {
    const catalog = buildCatalog(withQuiz(10));
    expect(catalog).toHaveLength(410);
    expect(quizOf(catalog)).toHaveLength(60);
  });

  it('counts the four families: 8 run, 8 total, 4 climb and 4 per category', () => {
    const catalog = quizOf(buildCatalog(withQuiz(10)));
    const counts = catalog.reduce<Record<string, number>>((all, def) => ({ ...all, [def.family]: (all[def.family] ?? 0) + 1 }), {});
    expect(counts).toEqual({ 'quiz.run': 8, 'quiz.total': 8, 'quiz.climb': 4, 'quiz.category': 40 });
  });

  it('gives the run, total and climb medals the tiers the plan lists', () => {
    const catalog = buildCatalog(withQuiz(1));
    const tiers = (prefix: string) =>
      Object.fromEntries(catalog.filter((def) => def.id.startsWith(prefix)).map((def) => [def.id, def.tier]));
    expect(tiers('quiz.run.')).toEqual({
      'quiz.run.3': 'bronze',
      'quiz.run.5': 'bronze',
      'quiz.run.10': 'silver',
      'quiz.run.20': 'silver',
      'quiz.run.30': 'gold',
      'quiz.run.50': 'gold',
      'quiz.run.75': 'platinum',
      'quiz.run.100': 'platinum',
    });
    expect(tiers('quiz.total.')).toEqual({
      'quiz.total.10': 'bronze',
      'quiz.total.50': 'bronze',
      'quiz.total.100': 'silver',
      'quiz.total.250': 'silver',
      'quiz.total.400': 'gold',
      'quiz.total.600': 'gold',
      'quiz.total.800': 'platinum',
      'quiz.total.1000': 'platinum',
    });
    expect(tiers('quiz.climb.')).toEqual({ 'quiz.climb.1': 'bronze', 'quiz.climb.5': 'silver', 'quiz.climb.20': 'gold', 'quiz.climb.50': 'platinum' });
  });

  it('sets each category medal at its share, rounded up, with the category name as text', () => {
    const categories = [
      { slug: 'fixture-odd', name: 'فئة تجريبية أ', total: 10 },
      { slug: 'fixture-small', name: 'فئة تجريبية ب', total: 1 },
    ];
    const catalog = buildCatalog({ ...fixtureContentFacts(), quizCategories: categories });
    const target = (id: string) => catalog.find((def) => def.id === id)?.rule;
    expect(target('quiz.category.fixture-odd.25')).toEqual({ kind: 'quiz-category', category: 'fixture-odd', target: 3 });
    expect(target('quiz.category.fixture-odd.50')).toEqual({ kind: 'quiz-category', category: 'fixture-odd', target: 5 });
    expect(target('quiz.category.fixture-odd.100')).toEqual({ kind: 'quiz-category', category: 'fixture-odd', target: 10 });
    expect(target('quiz.category.fixture-small.25')).toEqual({ kind: 'quiz-category', category: 'fixture-small', target: 1 });
    expect(catalog.find((def) => def.id === 'quiz.category.fixture-odd.75')?.text.name).toBe('فئة تجريبية أ');
    expect(catalog.find((def) => def.id === 'quiz.category.fixture-odd.75')?.tier).toBe('gold');
  });

  it('leaves out a category with no questions', () => {
    const catalog = buildCatalog({ ...fixtureContentFacts(), quizCategories: [{ slug: 'fixture-empty', name: 'فارغة', total: 0 }] });
    expect(quizOf(catalog)).toHaveLength(8 + 8 + 4);
  });

  it('keeps the tiers within the four tiers', () => {
    for (const def of quizOf(buildCatalog(withQuiz(10)))) {
      expect(BADGE_TIERS).toContain(def.tier as BadgeTier);
    }
  });

  it('gives each quiz medal the title and description keys of its family', () => {
    const catalog = buildCatalog(withQuiz(1));
    expect(catalog.find((def) => def.id === 'quiz.run.3')?.text).toMatchObject({
      titleKey: 'rewards.quiz.run.title',
      descriptionKey: 'rewards.quiz.run.description',
      count: 3,
    });
    expect(catalog.find((def) => def.id === 'quiz.category.fixture-category-1.100')?.text).toMatchObject({
      titleKey: 'rewards.quiz.category.100.title',
      descriptionKey: 'rewards.quiz.category.description',
      number: 20,
    });
  });

  it('catalogFor caches the quiz catalog per content read', () => {
    const content = withQuiz(2);
    expect(catalogFor(content)).toBe(catalogFor(content));
    expect(quizOf(catalogFor(content))).toHaveLength(2 * 4 + 8 + 8 + 4);
  });

  it('files the four families in the quiz group', () => {
    expect(BADGE_GROUPS.quiz).toEqual(['quiz.run', 'quiz.total', 'quiz.climb', 'quiz.category']);
    expect(groupOfFamily('quiz.run')).toBe('quiz');
    expect(groupOfFamily('quiz.category')).toBe('quiz');
  });
});

describe('quiz rule values', () => {
  const totals: QuizTotals = {
    ...EMPTY_QUIZ_TOTALS,
    bestRun: 12,
    rightTotal: 77,
    hardClimbs: 2,
    rightByCategory: new Map([['fixture-category-1', 4]]),
  };
  const snapshot = emptySnapshot({ quiz: totals });

  it('reads each quiz rule from the snapshot', () => {
    expect(ruleValue({ kind: 'quiz-run', target: 10 }, snapshot)).toEqual({ value: 12, target: 10 });
    expect(ruleValue({ kind: 'quiz-total', target: 50 }, snapshot)).toEqual({ value: 77, target: 50 });
    expect(ruleValue({ kind: 'quiz-climb', target: 5 }, snapshot)).toEqual({ value: 2, target: 5 });
    expect(ruleValue({ kind: 'quiz-category', category: 'fixture-category-1', target: 5 }, snapshot)).toEqual({ value: 4, target: 5 });
    expect(ruleValue({ kind: 'quiz-category', category: 'fixture-category-9', target: 5 }, snapshot)).toEqual({ value: 0, target: 5 });
  });
});
