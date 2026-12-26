import type { SqlExecutor } from '@/core/db/sql-executor';

import { bookVerseKey, resolveBookVerses } from './bookVerses';
import type { BookBlock, BookRun } from './bookModel';

const mockBatch = jest.fn();
jest.mock('@/features/azkar/data/content-repository', () => ({
  getQuranSegmentTextsBatch: (...args: unknown[]) => mockBatch(...args),
}));

const db = {} as SqlExecutor;
const paragraph = (t: BookRun[]): BookBlock => ({ k: 'p', t });

beforeEach(() => {
  mockBatch.mockReset();
});

describe('bookVerseKey', () => {
  it('keys a place by all five of its fields', () => {
    expect(bookVerseKey([2, 5, 7, null, null])).toBe('2:5:7::');
    expect(bookVerseKey([2, 5, 5, 1, 3])).toBe('2:5:5:1:3');
    expect(bookVerseKey([2, 5, 5, 1, 3])).not.toBe(bookVerseKey([2, 5, 5, 1, 4]));
  });
});

describe('resolveBookVerses', () => {
  it('makes no query when the booklet quotes nothing', () => {
    expect(resolveBookVerses(db, [paragraph(['FIXTURE words'])], [])).toEqual(new Map());
    expect(mockBatch).not.toHaveBeenCalled();
  });

  it('resolves each distinct place once, in one batch, and joins its verses with one space', () => {
    mockBatch.mockReturnValue([['FIXTURE verse A', 'FIXTURE verse B'], ['FIXTURE word run ']]);
    const blocks = [paragraph(['before ', { q: [1, 1, 2, null, null] }, ' and ', { q: [3, 4, 4, 2, 5] }]), paragraph([{ q: [1, 1, 2, null, null] }])];
    const notes: BookRun[][] = [[{ q: [3, 4, 4, 2, 5] }]];

    const resolved = resolveBookVerses(db, blocks, notes);

    expect(mockBatch).toHaveBeenCalledTimes(1);
    expect(mockBatch.mock.calls[0]?.[1]).toEqual([
      { kind: 'quran', quranSurah: 1, quranVerseFrom: 1, quranVerseTo: 2, wordFrom: null, wordTo: null },
      { kind: 'quran', quranSurah: 3, quranVerseFrom: 4, quranVerseTo: 4, wordFrom: 2, wordTo: 5 },
    ]);
    expect(resolved.get(bookVerseKey([1, 1, 2, null, null]))).toBe('FIXTURE verse A FIXTURE verse B');
    expect(resolved.get(bookVerseKey([3, 4, 4, 2, 5]))).toBe('FIXTURE word run ');
  });

  it('leaves a place that does not resolve out of the map, so it draws nothing', () => {
    mockBatch.mockReturnValue([[]]);
    const resolved = resolveBookVerses(db, [paragraph([{ q: [9, 9, 9, null, null] }])], []);
    expect(resolved.has(bookVerseKey([9, 9, 9, null, null]))).toBe(false);
  });
});
