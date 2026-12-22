import { addDays, planProgress } from './data/plan';
import {
  changedFields,
  elapsedDays,
  endDateOf,
  keyToDate,
  pagesLeftAtStartOfDay,
  pagesPerDayOf,
  shownDays,
  storedFromDays,
  storedFromEndDate,
  storedFromPagesPerDay,
} from './khatma-form';

const TODAY = '2026-12-22';

describe('khatma form maths (ADR 0129, ADR 0130)', () => {
  it('a new khatma from today shows and stores the days it was given', () => {
    expect(shownDays(30, TODAY, TODAY)).toBe(30);
    expect(storedFromDays(30, TODAY, TODAY)).toBe(30);
    expect(endDateOf(30, TODAY)).toBe(addDays(TODAY, 29));
  });

  it('an edit on day 12 of 30 shows the 19 days left and stores 11 + 19', () => {
    const start = addDays(TODAY, -11);
    expect(elapsedDays(start, TODAY)).toBe(11);
    expect(shownDays(30, start, TODAY)).toBe(19);
    expect(storedFromDays(19, start, TODAY)).toBe(30);
  });

  it('an overdue khatma shows 1 day left, and keeps its stored duration when the pace is untouched', () => {
    const start = addDays(TODAY, -40);
    expect(shownDays(30, start, TODAY)).toBe(1);
    // The screen stores the state value; only a pace edit recomputes it, so an untouched overdue khatma keeps 30.
    expect(storedFromDays(1, start, TODAY)).toBe(41);
  });

  it('an upcoming khatma counts from its start date, not from today', () => {
    const start = addDays(TODAY, 5);
    expect(elapsedDays(start, TODAY)).toBe(0);
    expect(shownDays(30, start, TODAY)).toBe(30);
    expect(storedFromDays(30, start, TODAY)).toBe(30);
  });

  it('end date mode counts the days from the first counted day, inclusive', () => {
    const start = addDays(TODAY, -11);
    const end = endDateOf(30, start);
    expect(end).toBe(addDays(TODAY, 18));
    expect(storedFromEndDate(end, start, TODAY)).toBe(30);
    expect(storedFromEndDate(TODAY, TODAY, TODAY)).toBe(1);
  });

  it('pages mode: the days left are the pages left at the start of today over the pages a day', () => {
    const logs = [
      { date: addDays(TODAY, -1), pagesRead: 10 },
      { date: TODAY, pagesRead: 3 },
    ];
    // 50 pages in the range, 10 before today: 40 left at the start of today.
    expect(pagesLeftAtStartOfDay(50, logs, TODAY)).toBe(40);
    expect(storedFromPagesPerDay(5, TODAY, TODAY, 40)).toBe(8);
    expect(pagesPerDayOf(8, TODAY, TODAY, 40)).toBe(5);
  });

  it('an unchanged pace keeps the duration: days, end date and pages round trips', () => {
    const start = addDays(TODAY, -11);
    const stored = 30;
    const left = pagesLeftAtStartOfDay(555, [], TODAY);

    // Days -> end date -> days
    expect(storedFromEndDate(endDateOf(stored, start), start, TODAY)).toBe(stored);
    // Days -> pages -> days, with the pages shown from the stored value
    const perDay = pagesPerDayOf(stored, start, TODAY, left);
    expect(perDay).toBe(Math.ceil(555 / 19));
    expect(storedFromDays(shownDays(stored, start, TODAY), start, TODAY)).toBe(stored);
  });

  it('a stored duration matches the planProgress target on an edit day', () => {
    const start = addDays(TODAY, -11);
    const progress = planProgress({ startDate: start, durationDays: 30 }, [], TODAY, 555);
    expect(progress.daysLeft).toBe(19);
    expect(pagesPerDayOf(30, start, TODAY, 555)).toBe(progress.todayTarget);
  });

  it('parses a date key as local midnight', () => {
    const date = keyToDate('2027-02-08');
    expect(date.getFullYear()).toBe(2027);
    expect(date.getMonth()).toBe(1);
    expect(date.getDate()).toBe(8);
  });
});

describe('changedFields (ADR 0130 item 6)', () => {
  const plan = {
    clientUpdatedAt: 1,
    completedAt: null,
    durationDays: 30,
    endVerseId: 6236,
    id: 'plan-1',
    name: null,
    startDate: TODAY,
    startVerseId: 1,
    status: 'active' as const,
    type: 'tilawah' as const,
  };
  const same = {
    name: null,
    type: 'tilawah' as const,
    durationDays: 30,
    startVerseId: 1,
    endVerseId: 6236,
    startDate: TODAY,
  };

  it('is empty when nothing changed, so an untouched overdue khatma keeps its duration', () => {
    expect(changedFields(plan, same)).toEqual({});
  });

  it('patches only the fields that changed', () => {
    expect(changedFields(plan, { ...same, name: 'رمضان', durationDays: 45 })).toEqual({
      durationDays: 45,
      name: 'رمضان',
    });
    expect(changedFields(plan, { ...same, type: 'review' })).toEqual({ type: 'review' });
  });
});
