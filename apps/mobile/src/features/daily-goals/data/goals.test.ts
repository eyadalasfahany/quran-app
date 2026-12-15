import { storage, storageKeys } from '@/core/storage/mmkv';

import {
  MISBAHA_GOAL_DEFAULT,
  MISBAHA_GOAL_MAX,
  MISBAHA_GOAL_MIN,
  NO_DAILY_GOALS,
  PAGES_GOAL_DEFAULT,
  PAGES_GOAL_MAX,
  PAGES_GOAL_MIN,
  pagesGoalOn,
  parseDailyGoals,
  readDailyGoals,
  saveDailyGoals,
  setMisbahaGoalOn,
  setSessionGoal,
  setWirdGoal,
  stepMisbahaGoal,
  stepPagesTarget,
} from './goals';

const TODAY = '2026-12-15';

describe('parseDailyGoals', () => {
  it('has nothing on by default, and a one-page goal', () => {
    expect(parseDailyGoals(undefined)).toEqual(NO_DAILY_GOALS);
    expect(NO_DAILY_GOALS).toEqual({
      misbahaTarget: null,
      pagesHistory: [],
      pagesTarget: 1,
      sessions: [],
      wird: false,
    });
    expect(PAGES_GOAL_DEFAULT).toBe(1);
  });

  it('keeps the valid fields of a damaged value and drops the rest', () => {
    expect(
      parseDailyGoals(
        JSON.stringify({
          misbahaTarget: 100,
          sessions: ['morning', 3, 'morning'],
          wird: true,
        }),
      ),
    ).toEqual({
      misbahaTarget: 100,
      pagesHistory: [],
      pagesTarget: 1,
      sessions: ['morning'],
      wird: true,
    });
    expect(parseDailyGoals(JSON.stringify({ misbahaTarget: 0, sessions: 'morning', wird: 'yes' }))).toEqual(
      NO_DAILY_GOALS,
    );
    expect(parseDailyGoals('{broken')).toEqual(NO_DAILY_GOALS);
  });

  it('reads a saved page goal in range and gives 1 for old values without the field', () => {
    expect(
      parseDailyGoals(
        JSON.stringify({
          misbahaTarget: null,
          pagesTarget: 12,
          sessions: [],
          wird: false,
        }),
      ).pagesTarget,
    ).toBe(12);
    expect(parseDailyGoals(JSON.stringify({ misbahaTarget: null, sessions: [], wird: false })).pagesTarget).toBe(1);
  });

  it('gives 1 for a page goal out of range, not an integer, or not a number', () => {
    for (const pagesTarget of [0, PAGES_GOAL_MAX + 1, 1.5, '5', null]) {
      expect(parseDailyGoals(JSON.stringify({ pagesTarget })).pagesTarget).toBe(1);
    }
  });

  it('keeps the first and last page of the mushaf as goals', () => {
    expect(parseDailyGoals(JSON.stringify({ pagesTarget: PAGES_GOAL_MIN })).pagesTarget).toBe(PAGES_GOAL_MIN);
    expect(parseDailyGoals(JSON.stringify({ pagesTarget: PAGES_GOAL_MAX })).pagesTarget).toBe(PAGES_GOAL_MAX);
  });

  it('reads a valid page history, sorted by date', () => {
    const raw = JSON.stringify({
      pagesHistory: [
        { from: '2026-12-10', target: 3 },
        { from: '2026-11-01', target: 2 },
      ],
      pagesTarget: 3,
    });
    expect(parseDailyGoals(raw).pagesHistory).toEqual([
      { from: '2026-11-01', target: 2 },
      { from: '2026-12-10', target: 3 },
    ]);
  });

  it('drops history entries with a bad date, a bad target, or no date at all', () => {
    const raw = JSON.stringify({
      pagesHistory: [
        { from: '2026-12-01', target: 4 },
        { from: '2026-13-01', target: 4 },
        { from: '2026-02-30', target: 4 },
        { from: '01-12-2026', target: 4 },
        { from: 20261201, target: 4 },
        { from: '2026-12-02', target: 0 },
        { from: '2026-12-03', target: 605 },
        { from: '2026-12-04', target: 2.5 },
        { from: '2026-12-05', target: '2' },
        { target: 3 },
        null,
        'x',
      ],
    });
    expect(parseDailyGoals(raw).pagesHistory).toEqual([{ from: '2026-12-01', target: 4 }]);
  });

  it('keeps one entry per date, and the last one wins', () => {
    const raw = JSON.stringify({
      pagesHistory: [
        { from: '2026-12-10', target: 2 },
        { from: '2026-12-01', target: 5 },
        { from: '2026-12-10', target: 7 },
      ],
    });
    expect(parseDailyGoals(raw).pagesHistory).toEqual([
      { from: '2026-12-01', target: 5 },
      { from: '2026-12-10', target: 7 },
    ]);
  });

  it('gives an empty history for a history that is not a list', () => {
    expect(parseDailyGoals(JSON.stringify({ pagesHistory: { from: '2026-12-01', target: 4 } })).pagesHistory).toEqual(
      [],
    );
    expect(parseDailyGoals(JSON.stringify({ pagesHistory: 'none' })).pagesHistory).toEqual([]);
  });
});

describe('stepPagesTarget', () => {
  it('steps the page goal by one and clamps it to 1..604', () => {
    expect(stepPagesTarget(NO_DAILY_GOALS, 1, TODAY).pagesTarget).toBe(2);
    expect(stepPagesTarget({ ...NO_DAILY_GOALS, pagesTarget: 2 }, -1, TODAY).pagesTarget).toBe(1);
    expect(stepPagesTarget({ ...NO_DAILY_GOALS, pagesTarget: 600 }, 10, TODAY).pagesTarget).toBe(PAGES_GOAL_MAX);
  });

  it('leaves the other goals alone', () => {
    const goals = {
      misbahaTarget: 100,
      pagesHistory: [],
      pagesTarget: 3,
      sessions: ['morning'],
      wird: true,
    };
    expect(stepPagesTarget(goals, 1, TODAY)).toEqual({
      ...goals,
      pagesHistory: [
        { from: '1970-01-01', target: 3 },
        { from: TODAY, target: 4 },
      ],
      pagesTarget: 4,
    });
  });

  it('saves the new value from today in the history', () => {
    const goals = stepPagesTarget(NO_DAILY_GOALS, 2, TODAY);
    expect(goals.pagesHistory).toEqual([{ from: TODAY, target: 3 }]);
  });

  it('replaces today’s entry when the goal is changed again on the same day', () => {
    const once = stepPagesTarget(NO_DAILY_GOALS, 2, TODAY);
    const twice = stepPagesTarget(once, 1, TODAY);
    expect(twice.pagesHistory).toEqual([{ from: TODAY, target: 4 }]);
    expect(twice.pagesTarget).toBe(4);
  });

  it('keeps earlier entries and appends a new day after them', () => {
    const earlier = {
      ...NO_DAILY_GOALS,
      pagesHistory: [{ from: '2026-12-01', target: 1 }],
      pagesTarget: 3,
    };
    const next = stepPagesTarget(earlier, 1, TODAY);
    expect(next.pagesHistory).toEqual([
      { from: '2026-12-01', target: 1 },
      { from: TODAY, target: 4 },
    ]);
  });

  it('returns the goals unchanged when the step is clamped', () => {
    const atMin = stepPagesTarget(NO_DAILY_GOALS, -1, TODAY);
    expect(atMin).toBe(NO_DAILY_GOALS);
    const atMax = {
      ...NO_DAILY_GOALS,
      pagesHistory: [{ from: '2026-12-01', target: PAGES_GOAL_MAX }],
      pagesTarget: PAGES_GOAL_MAX,
    };
    expect(stepPagesTarget(atMax, 1, TODAY)).toBe(atMax);
  });
});

describe('pagesGoalOn', () => {
  const history = [
    { from: '2026-12-01', target: 3 },
    { from: '2026-12-10', target: 5 },
  ];
  const goals = { pagesHistory: history, pagesTarget: 5 };

  it('gives the default for a day before the first change', () => {
    expect(pagesGoalOn(goals, '2026-11-30')).toBe(PAGES_GOAL_DEFAULT);
  });

  it('gives the goal of the last change on or before the day, between changes', () => {
    expect(pagesGoalOn(goals, '2026-12-01')).toBe(3);
    expect(pagesGoalOn(goals, '2026-12-09')).toBe(3);
  });

  it('gives the goal set on the day itself, and the current goal for today', () => {
    expect(pagesGoalOn(goals, '2026-12-10')).toBe(5);
    expect(pagesGoalOn(goals, '2026-12-20')).toBe(5);
  });

  it('gives the current goal for every day when there is no history (saves from before the history)', () => {
    expect(pagesGoalOn({ pagesHistory: [], pagesTarget: 7 }, '2026-01-01')).toBe(7);
    expect(pagesGoalOn({ pagesHistory: [], pagesTarget: 7 }, '2026-12-15')).toBe(7);
  });

  it('gives the goal from a step taken today to today, and the default before it', () => {
    const stepped = stepPagesTarget(NO_DAILY_GOALS, 2, TODAY);
    expect(pagesGoalOn(stepped, TODAY)).toBe(3);
    expect(pagesGoalOn(stepped, '2026-12-14')).toBe(PAGES_GOAL_DEFAULT);
  });
});

describe('goal changes', () => {
  it('turns the wird on and off', () => {
    expect(setWirdGoal(NO_DAILY_GOALS, true).wird).toBe(true);
    expect(setWirdGoal({ ...NO_DAILY_GOALS, wird: true }, false).wird).toBe(false);
  });

  it('tracks a session once, and stops tracking it', () => {
    const on = setSessionGoal(setSessionGoal(NO_DAILY_GOALS, 'morning', true), 'morning', true);
    expect(on.sessions).toEqual(['morning']);

    expect(setSessionGoal(on, 'morning', false).sessions).toEqual([]);
    expect(setSessionGoal(on, 'evening', false).sessions).toEqual(['morning']);
  });

  it('switches the misbaha goal on at the default, keeps an earlier value, and switches it off', () => {
    expect(setMisbahaGoalOn(NO_DAILY_GOALS, true).misbahaTarget).toBe(MISBAHA_GOAL_DEFAULT);
    expect(setMisbahaGoalOn({ ...NO_DAILY_GOALS, misbahaTarget: 250 }, true).misbahaTarget).toBe(250);
    expect(setMisbahaGoalOn({ ...NO_DAILY_GOALS, misbahaTarget: 250 }, false).misbahaTarget).toBeNull();
  });

  it('steps the misbaha goal within its range', () => {
    const goal = { ...NO_DAILY_GOALS, misbahaTarget: 100 };
    expect(stepMisbahaGoal(goal, 1).misbahaTarget).toBe(101);
    expect(stepMisbahaGoal(goal, -1).misbahaTarget).toBe(99);
    expect(stepMisbahaGoal({ ...goal, misbahaTarget: MISBAHA_GOAL_MIN }, -1).misbahaTarget).toBe(MISBAHA_GOAL_MIN);
    expect(stepMisbahaGoal({ ...goal, misbahaTarget: MISBAHA_GOAL_MAX }, 1).misbahaTarget).toBe(MISBAHA_GOAL_MAX);
  });

  it('does not move a goal that is off', () => {
    expect(stepMisbahaGoal(NO_DAILY_GOALS, 1)).toEqual(NO_DAILY_GOALS);
  });
});

describe('daily goals storage', () => {
  beforeEach(() => {
    storage.remove(storageKeys.dailyGoals);
  });

  it('saves and reads back the goals', () => {
    const goals = {
      misbahaTarget: 33,
      pagesHistory: [{ from: TODAY, target: 4 }],
      pagesTarget: 4,
      sessions: ['evening'],
      wird: true,
    };
    saveDailyGoals(goals);

    expect(readDailyGoals()).toEqual(goals);
  });

  it('reads nothing on a fresh install', () => {
    expect(readDailyGoals()).toEqual(NO_DAILY_GOALS);
  });
});

describe('a save from before the pages history', () => {
  it('keeps its goal for the past days on the first change', () => {
    const old = {
      ...parseDailyGoals(JSON.stringify({ pagesTarget: 5 })),
      pagesHistory: [],
    };
    const next = stepPagesTarget(old, 1, '2026-12-15');
    expect(next.pagesTarget).toBe(6);
    expect(pagesGoalOn(next, '2026-12-10')).toBe(5);
    expect(pagesGoalOn(next, '2026-12-15')).toBe(6);
    const reread = parseDailyGoals(JSON.stringify(next));
    expect(pagesGoalOn(reread, '2026-12-10')).toBe(5);
  });
});
