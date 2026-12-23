import {
  addDays,
  dailyTarget,
  diffDays,
  durationForEndDate,
  durationForPagesPerDay,
  durationFromToday,
  pagesInRange,
  planDayIndex,
  planProgress,
  toLocalDateString,
} from './plan';
import { MUSHAF_PAGE_COUNT } from './model';

describe('khatma plan math', () => {
  describe('toLocalDateString', () => {
    it('formats local calendar dates', () => {
      expect(toLocalDateString(new Date(2026, 0, 5))).toBe('2026-01-05');
      expect(toLocalDateString(new Date(2026, 11, 31))).toBe('2026-12-31');
    });
  });

  describe('addDays', () => {
    it('crosses month and year boundaries', () => {
      expect(addDays('2026-01-30', 2)).toBe('2026-02-01');
      expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    });
  });

  describe('diffDays', () => {
    it('counts whole local days between date strings', () => {
      expect(diffDays('2026-01-01', '2026-01-01')).toBe(0);
      expect(diffDays('2026-01-01', '2026-01-31')).toBe(30);
      expect(diffDays('2026-02-28', '2026-03-01')).toBe(1);
    });
  });

  describe('durationFromToday', () => {
    it('returns N on the first day of the plan', () => {
      expect(durationFromToday('2026-01-01', '2026-01-01', 60)).toBe(60);
    });

    it('adds the elapsed days to N (day 12 with 60 stores 71)', () => {
      expect(durationFromToday('2026-01-01', '2026-01-12', 60)).toBe(71);
    });

    it('adds the elapsed days when the plan is already past its end', () => {
      expect(durationFromToday('2026-01-01', '2026-02-15', 60)).toBe(105);
    });

    it('returns N when the start date is in the future', () => {
      expect(durationFromToday('2026-02-01', '2026-01-12', 30)).toBe(30);
    });
  });

  describe('pagesInRange', () => {
    it('counts both ends of the range, and a single page is 1', () => {
      expect(pagesInRange(1, MUSHAF_PAGE_COUNT)).toBe(MUSHAF_PAGE_COUNT);
      expect(pagesInRange(582, MUSHAF_PAGE_COUNT)).toBe(23);
      expect(pagesInRange(MUSHAF_PAGE_COUNT, MUSHAF_PAGE_COUNT)).toBe(1);
    });
  });

  describe('stored duration from each pace', () => {
    it('gives the same duration for the same plan by days, end date and pages a day (604 pages, 29 days)', () => {
      const pagesTotal = MUSHAF_PAGE_COUNT;
      const pagesPerDay = dailyTarget(pagesTotal, 29);

      expect(pagesPerDay).toBe(21);
      expect(durationFromToday('2026-01-01', '2026-01-01', 29)).toBe(29);
      expect(durationForEndDate('2026-01-01', '2026-01-29')).toBe(29);
      expect(durationForPagesPerDay(pagesTotal, pagesPerDay)).toBe(29);
    });

    it('counts an end date on the start date as one day', () => {
      expect(durationForEndDate('2026-01-01', '2026-01-01')).toBe(1);
    });
  });

  describe('dailyTarget', () => {
    it('ceil-divides remaining pages by remaining days', () => {
      expect(dailyTarget(MUSHAF_PAGE_COUNT, 30)).toBe(21);
      expect(dailyTarget(MUSHAF_PAGE_COUNT, 7)).toBe(87);
      expect(dailyTarget(3, 5)).toBe(1);
    });

    it('returns all remaining pages when no days are left', () => {
      expect(dailyTarget(12, 0)).toBe(12);
      expect(dailyTarget(12, -2)).toBe(12);
    });
  });

  describe('planDayIndex', () => {
    it('is 1-based and clamps before start and after end', () => {
      expect(planDayIndex('2026-03-10', '2026-03-05', 30)).toBe(1);
      expect(planDayIndex('2026-03-10', '2026-03-10', 30)).toBe(1);
      expect(planDayIndex('2026-03-10', '2026-03-12', 30)).toBe(3);
      expect(planDayIndex('2026-03-10', '2026-05-01', 30)).toBe(30);
    });
  });

  describe('planProgress', () => {
    const plan = { startDate: '2026-01-01', durationDays: 30 };

    it('redistributes after a missed day with zero pages read', () => {
      const progress = planProgress(plan, [], '2026-01-03', MUSHAF_PAGE_COUNT);
      expect(progress.dayIndex).toBe(3);
      expect(progress.pagesRead).toBe(0);
      expect(progress.daysLeft).toBe(28);
      expect(progress.todayTarget).toBe(22);
    });

    it('detects completion when logged pages meet the total', () => {
      const progress = planProgress(
        plan,
        [
          { date: '2026-01-01', pagesRead: 300 },
          { date: '2026-01-02', pagesRead: 304 },
        ],
        '2026-01-02',
        MUSHAF_PAGE_COUNT,
      );
      expect(progress.completed).toBe(true);
      expect(progress.pagesLeft).toBe(0);
    });

    it('spreads the start-of-day remainder over the new duration counted from today', () => {
      const changed = { startDate: '2026-01-01', durationDays: durationFromToday('2026-01-01', '2026-01-12', 60) };
      const progress = planProgress(
        changed,
        [
          { date: '2026-01-01', pagesRead: 120 },
          { date: '2026-01-05', pagesRead: 100 },
        ],
        '2026-01-12',
        MUSHAF_PAGE_COUNT,
      );
      expect(progress.daysLeft).toBe(60);
      expect(progress.pagesRead).toBe(220);
      expect(progress.todayTarget).toBe(7);
    });

    it('has no target before the start date, and the plan counts from its start', () => {
      const future = { startDate: '2026-02-01', durationDays: 30 };
      const progress = planProgress(future, [], '2026-01-12', MUSHAF_PAGE_COUNT);
      expect(progress.todayTarget).toBe(0);
      expect(progress.dayIndex).toBe(1);
      expect(progress.daysLeft).toBe(30);
      expect(progress.pagesLeft).toBe(MUSHAF_PAGE_COUNT);
    });

    it('tracks logged dates', () => {
      const progress = planProgress(plan, [{ date: '2026-01-01', pagesRead: 5 }], '2026-01-02', 100);
      expect(progress.loggedDates).toEqual(new Set(['2026-01-01']));
    });

    describe('today target stays fixed during the day', () => {
      const weekPlan = { startDate: '2026-01-01', durationDays: 7 };

      it('is 87 on day 1 with no log', () => {
        const progress = planProgress(weekPlan, [], '2026-01-01', MUSHAF_PAGE_COUNT);
        expect(progress.todayTarget).toBe(87);
        expect(progress.pagesToday).toBe(0);
      });

      it('stays 87 after 76 logged today, with pagesToday 76', () => {
        const progress = planProgress(
          weekPlan,
          [{ date: '2026-01-01', pagesRead: 76 }],
          '2026-01-01',
          MUSHAF_PAGE_COUNT,
        );
        expect(progress.todayTarget).toBe(87);
        expect(progress.pagesToday).toBe(76);
      });

      it('stays 87 after the full 87 logged today', () => {
        const progress = planProgress(
          weekPlan,
          [{ date: '2026-01-01', pagesRead: 87 }],
          '2026-01-01',
          MUSHAF_PAGE_COUNT,
        );
        expect(progress.todayTarget).toBe(87);
      });

      it('on day 2 after 87 on day 1 is ceil(517/6) = 87', () => {
        const progress = planProgress(
          weekPlan,
          [{ date: '2026-01-01', pagesRead: 87 }],
          '2026-01-02',
          MUSHAF_PAGE_COUNT,
        );
        expect(progress.todayTarget).toBe(87);
      });

      it('on day 2 after 100 on day 1 is ceil(504/6) = 84', () => {
        const progress = planProgress(
          weekPlan,
          [{ date: '2026-01-01', pagesRead: 100 }],
          '2026-01-02',
          MUSHAF_PAGE_COUNT,
        );
        expect(progress.todayTarget).toBe(84);
      });

      it('after the plan ends, uses the pages left at the start of the day', () => {
        const progress = planProgress(
          weekPlan,
          [
            { date: '2026-01-01', pagesRead: 594 },
            { date: '2026-01-08', pagesRead: 4 },
          ],
          '2026-01-08',
          MUSHAF_PAGE_COUNT,
        );
        expect(progress.todayTarget).toBe(10);
        expect(progress.pagesToday).toBe(4);
      });
    });
  });
});
