import { storage, storageKeys } from '@/core/storage/mmkv';

import {
  activePause,
  endPause,
  MAX_PAUSE_DAYS,
  readPauses,
  startPause,
  subscribePauses,
} from './pauses';
import type { PauseRange } from './streak';

function store(value: unknown): void {
  storage.set(storageKeys.rewards.pauses, JSON.stringify(value));
}

describe('pauses', () => {
  beforeEach(() => {
    storage.remove(storageKeys.rewards.pauses);
  });

  afterAll(() => {
    storage.remove(storageKeys.rewards.pauses);
  });

  describe('readPauses', () => {
    it('reads nothing when no pause was stored', () => {
      expect(readPauses()).toEqual([]);
    });

    it('reads a corrupt value as no pauses', () => {
      storage.set(storageKeys.rewards.pauses, '{not json');
      expect(readPauses()).toEqual([]);
    });

    it('reads a value of the wrong shape as no pauses', () => {
      store({ from: '2026-03-01', to: '2026-03-02' });
      expect(readPauses()).toEqual([]);
      store([{ from: '2026-03-01' }]);
      expect(readPauses()).toEqual([]);
      store([{ from: '2026-3-1', to: '2026-03-02' }]);
      expect(readPauses()).toEqual([]);
      store([{ from: '2026-03-05', to: '2026-03-01' }]);
      expect(readPauses()).toEqual([]);
    });

    it('reads the stored pauses oldest first', () => {
      store([
        { from: '2026-03-10', to: '2026-03-12' },
        { from: '2026-03-01', to: '2026-03-02' },
      ]);
      expect(readPauses()).toEqual([
        { from: '2026-03-01', to: '2026-03-02' },
        { from: '2026-03-10', to: '2026-03-12' },
      ]);
    });
  });

  describe('startPause', () => {
    it('limits a pause to 14 days', () => {
      expect(MAX_PAUSE_DAYS).toBe(14);
    });

    it('starts today and runs for the days asked', () => {
      const result = startPause('2026-03-10', 3, ['2026-03-09']);
      expect(result).toEqual({ ok: true, pause: { from: '2026-03-10', to: '2026-03-12' } });
      expect(readPauses()).toEqual([{ from: '2026-03-10', to: '2026-03-12' }]);
    });

    it('starts tomorrow when today is already credited', () => {
      const result = startPause('2026-03-10', 2, ['2026-03-09', '2026-03-10']);
      expect(result).toEqual({ ok: true, pause: { from: '2026-03-11', to: '2026-03-12' } });
    });

    it('accepts the 1 and 14 day limits', () => {
      expect(startPause('2026-03-10', 1, [])).toMatchObject({ ok: true, pause: { from: '2026-03-10', to: '2026-03-10' } });
      storage.remove(storageKeys.rewards.pauses);
      expect(startPause('2026-03-10', 14, [])).toMatchObject({
        ok: true,
        pause: { from: '2026-03-10', to: '2026-03-23' },
      });
    });

    it('refuses a length outside 1 to 14 days', () => {
      expect(startPause('2026-03-10', 0, [])).toEqual({ ok: false, reason: 'length' });
      expect(startPause('2026-03-10', 15, [])).toEqual({ ok: false, reason: 'length' });
      expect(startPause('2026-03-10', 2.5, [])).toEqual({ ok: false, reason: 'length' });
      expect(readPauses()).toEqual([]);
    });

    it('refuses while a pause is active', () => {
      store([{ from: '2026-03-08', to: '2026-03-12' }]);
      expect(startPause('2026-03-10', 2, ['2026-03-07'])).toEqual({ ok: false, reason: 'active' });
    });

    it('refuses while a pause is upcoming', () => {
      store([{ from: '2026-03-12', to: '2026-03-14' }]);
      expect(startPause('2026-03-10', 2, ['2026-03-09'])).toEqual({ ok: false, reason: 'active' });
    });

    it('refuses until a day is read after the last pause ended', () => {
      store([{ from: '2026-03-01', to: '2026-03-05' }]);
      expect(startPause('2026-03-10', 2, ['2026-03-01', '2026-03-05'])).toEqual({
        ok: false,
        reason: 'needs_reading',
      });
    });

    it('allows a pause once a day after the last pause was read', () => {
      store([{ from: '2026-03-01', to: '2026-03-05' }]);
      expect(startPause('2026-03-10', 2, ['2026-03-06'])).toMatchObject({ ok: true });
    });

    it('ignores a read that is after today when checking for one', () => {
      store([{ from: '2026-03-01', to: '2026-03-05' }]);
      expect(startPause('2026-03-10', 2, ['2026-03-11'])).toEqual({ ok: false, reason: 'needs_reading' });
    });

    it('allows the first pause without any reading', () => {
      expect(startPause('2026-03-10', 2, [])).toMatchObject({ ok: true });
    });
  });

  describe('activePause', () => {
    it('finds the pause that covers the day, across a month end', () => {
      store([{ from: '2026-02-27', to: '2026-03-02' }]);
      expect(activePause('2026-03-01')).toEqual({ from: '2026-02-27', to: '2026-03-02' });
      expect(activePause('2026-03-03')).toBeNull();
    });
  });

  describe('endPause', () => {
    it('ends an active pause yesterday', () => {
      store([{ from: '2026-03-05', to: '2026-03-12' }]);
      endPause('2026-03-08');
      expect(readPauses()).toEqual([{ from: '2026-03-05', to: '2026-03-07' }]);
    });

    it('removes a pause that only starts today', () => {
      store([{ from: '2026-03-08', to: '2026-03-10' }]);
      endPause('2026-03-08');
      expect(readPauses()).toEqual([]);
    });

    it('removes upcoming pauses and keeps the ones that ended before today', () => {
      store([
        { from: '2026-03-01', to: '2026-03-02' },
        { from: '2026-03-05', to: '2026-03-07' },
        { from: '2026-03-09', to: '2026-03-11' },
      ]);
      endPause('2026-03-06');
      expect(readPauses()).toEqual([
        { from: '2026-03-01', to: '2026-03-02' },
        { from: '2026-03-05', to: '2026-03-05' },
      ]);
    });

    it('ends a pause that started yesterday at the end of yesterday', () => {
      store([{ from: '2026-03-09', to: '2026-03-12' }]);
      endPause('2026-03-10');
      expect(readPauses()).toEqual([{ from: '2026-03-09', to: '2026-03-09' }]);
    });
  });

  describe('subscribePauses', () => {
    it('calls the listener with the stored pauses after a change, until it unsubscribes', () => {
      const seen: PauseRange[][] = [];
      const unsubscribe = subscribePauses((pauses) => seen.push([...pauses]));

      startPause('2026-03-10', 2, []);
      expect(seen).toEqual([[{ from: '2026-03-10', to: '2026-03-11' }]]);

      unsubscribe();
      endPause('2026-03-10');
      expect(seen).toHaveLength(1);
    });
  });
});
