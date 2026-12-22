import { openAzkarUserDb } from '../../../../jest/azkar-test-db';
import { sumMetric } from '../data/activity-repository';
import { type AzkarLookup, reportAzkarCompletion, reportDhikrTap, sessionDailyLimit } from './azkar';
import { deferActivity, reportActivity } from './buffer';

jest.mock('./buffer', () => ({ reportActivity: jest.fn(), deferActivity: jest.fn() }));

const SESSION = 'category:morning';
const SESSION_KEY = '__session__';

function lookupOf(kind: string, unitKeys: string[]): AzkarLookup {
  return (categoryId) => (categoryId === 'morning' ? { kind, unitKeys } : undefined);
}

describe('azkar recording', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('reportDhikrTap', () => {
    it('counts an accepted tap on a unit with a sourced count', () => {
      reportDhikrTap('unit-a', 33);
      expect(reportActivity).toHaveBeenCalledWith('dhikr:unit-a');
    });

    it('counts nothing for a unit with no sourced count', () => {
      reportDhikrTap('unit-a', null);
      expect(reportActivity).not.toHaveBeenCalled();
    });
  });

  describe('reportAzkarCompletion', () => {
    const units = ['a', 'b'];

    it('counts a session once, when its last unit completes', () => {
      reportAzkarCompletion(
        { scopeKey: SESSION, before: new Set(['a']), after: new Set(['a', 'b']) },
        lookupOf('session', units),
      );
      expect(deferActivity).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['morning', 1],
      ['after_prayer', 5],
    ])('counts %s at most %i times a day, however often it is reset and finished again', (category, limit) => {
      const { database, executor } = openAzkarUserDb();
      const lookup: AzkarLookup = () => ({ kind: 'session', unitKeys: units });
      for (let round = 0; round < 7; round += 1) {
        reportAzkarCompletion({ scopeKey: `category:${category}`, before: new Set(['a']), after: new Set(units) }, lookup);
      }
      for (const [task] of jest.mocked(deferActivity).mock.calls) {
        task({ db: executor });
      }
      expect(sumMetric(`azkar_session:${category}`, { db: executor })).toBe(limit);
      expect(sessionDailyLimit(category)).toBe(limit);
      database.close();
    });

    it('counts nothing more when «إتمام» follows the last unit', () => {
      reportAzkarCompletion(
        { scopeKey: SESSION, before: new Set(['a', 'b']), after: new Set(['a', 'b', SESSION_KEY]) },
        lookupOf('session', units),
      );
      expect(deferActivity).not.toHaveBeenCalled();
    });

    it('counts a session marked with «إتمام» first, and not again when its units complete', () => {
      reportAzkarCompletion(
        { scopeKey: SESSION, before: new Set(), after: new Set([SESSION_KEY]) },
        lookupOf('session', units),
      );
      reportAzkarCompletion(
        { scopeKey: SESSION, before: new Set([SESSION_KEY]), after: new Set(['a', 'b', SESSION_KEY]) },
        lookupOf('session', units),
      );
      expect(deferActivity).toHaveBeenCalledTimes(1);
    });

    it('counts nothing for a tap that does not complete the session', () => {
      reportAzkarCompletion(
        { scopeKey: SESSION, before: new Set(), after: new Set(['a']) },
        lookupOf('session', units),
      );
      expect(deferActivity).not.toHaveBeenCalled();
    });

    it('counts nothing for a category that is not a session', () => {
      reportAzkarCompletion(
        { scopeKey: SESSION, before: new Set(['a']), after: new Set(['a', 'b']) },
        lookupOf('reference', units),
      );
      expect(deferActivity).not.toHaveBeenCalled();
    });

    it('counts nothing for an entry scope', () => {
      reportAzkarCompletion(
        { scopeKey: 'entry:x', before: new Set(['a']), after: new Set(['a', 'b']) },
        lookupOf('session', units),
      );
      expect(deferActivity).not.toHaveBeenCalled();
    });

    it('logs and counts nothing when the lookup fails', () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
      reportAzkarCompletion(
        { scopeKey: SESSION, before: new Set(['a']), after: new Set(['a', 'b']) },
        () => {
          throw new Error('content missing');
        },
      );
      expect(deferActivity).not.toHaveBeenCalled();
      expect(warn).toHaveBeenCalled();
      warn.mockRestore();
    });
  });
});
