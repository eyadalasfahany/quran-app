import type { DatabaseSync } from 'node:sqlite';

import { openAzkarContentDb } from '../../../../jest/azkar-test-db';
import { seedQuranVerseFixtures, seedQuranWordFixtures } from '../../../../jest/duas-pack-fixtures';
import type { AzkarSegment } from './model';
import { getQuranSegmentTexts, getQuranSegmentTextsBatch } from './content-repository';

type Slice = Pick<AzkarSegment, 'kind' | 'quranSurah' | 'quranVerseFrom' | 'quranVerseTo' | 'wordFrom' | 'wordTo'>;

const quran = (overrides: Partial<Slice>): Slice => ({
  kind: 'quran',
  quranSurah: 1,
  quranVerseFrom: 1,
  quranVerseTo: null,
  wordFrom: null,
  wordTo: null,
  ...overrides,
});

describe('getQuranSegmentTextsBatch', () => {
  const opened: DatabaseSync[] = [];

  afterEach(() => {
    for (const database of opened.splice(0)) {
      database.close();
    }
  });

  function seeded() {
    const { database, executor } = openAzkarContentDb();
    opened.push(database);
    seedQuranVerseFixtures(executor);
    seedQuranWordFixtures(executor);
    return executor;
  }

  it('gives the same texts as the one-segment reader for whole and partial quotes', () => {
    const executor = seeded();
    const segments: Slice[] = [
      quran({}),
      quran({ quranVerseTo: 2 }),
      quran({ wordFrom: 2, wordTo: 3 }),
      quran({ wordFrom: 1, wordTo: 4, quranVerseTo: 1 }),
      quran({ quranVerseTo: 2, wordFrom: 2 }),
      quran({ quranSurah: 9 }),
      { ...quran({}), kind: 'text' },
    ];

    const batch = getQuranSegmentTextsBatch(executor, segments);

    expect(batch).toEqual(segments.map((segment) => getQuranSegmentTexts(executor, segment)));
  });

  it('returns the placeholder verse for a whole quote and the sliced words for a partial one', () => {
    const executor = seeded();

    expect(getQuranSegmentTextsBatch(executor, [quran({}), quran({ wordFrom: 2, wordTo: 3 })])).toEqual([
      ['FIXTURE verse 1:1 — not Quran'],
      ['كلمة٢ كلمة٣'],
    ]);
  });

  it('returns an empty list for an empty batch, with no reads needed', () => {
    expect(getQuranSegmentTextsBatch(seeded(), [])).toEqual([]);
  });
});
