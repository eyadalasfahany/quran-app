import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { openAzkarContentDb, openAzkarUserDb } from '../../../../jest/azkar-test-db';
import {
  seedDuasPackFixture,
  seedDuasV2Fixture,
  seedGroupQuranSpanFixture,
  seedQuranVerseFixtures,
  seedSourcedDuaFixture,
} from '../../../../jest/duas-pack-fixtures';
import { listDuaFavoriteCards } from './favorite-cards';
import { listDuaFavorites, toggleDuaFavorite } from './favorites-repository';

const TITLE = 'FIXTURE title 1 — not a dua';
const GROUP_TITLE = 'FIXTURE group title — not a dua';

function seed(executor: SqlExecutor): void {
  executor.run(
    `INSERT INTO installed_resources (resource_id, "group", version, sha256, last_checked_at)
     VALUES (50, 'duas', 1, 'fixture', 0)`,
  );
  executor.run(
    `INSERT INTO dua_items (resource_id, id, dua_key, kind, group_id, position)
     VALUES (50, 1, 'quran:1:1', 'quran', NULL, 1),
            (50, 10, 'hadeethenc:1', 'hadith', NULL, 2)`,
  );
  executor.run(
    `INSERT INTO dua_quran_spans (resource_id, item_id, surah, verse_from, verse_to)
     VALUES (50, 1, 1, 1, NULL)`,
  );
  executor.run(
    `INSERT INTO dua_hadith (resource_id, item_id, hadeeth_id, title, hadeeth, attribution, grade, explanation, reference, hints, text_search, source_url)
     VALUES (50, 10, 1, ?, 'FIXTURE text 1 — not a dua', 'FIXTURE attr', NULL, NULL, NULL, NULL, 'fixture', 'https://example.test/1')`,
    [TITLE],
  );
  seedQuranVerseFixtures(executor);
}

const reference = (ref: { surah: number; verseFrom: number; verseTo: number } | null) =>
  ref === null ? null : `FIXTURE ref ${ref.surah}:${ref.verseFrom}-${ref.verseTo}`;

describe('listDuaFavoriteCards', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;

  beforeEach(() => {
    const opened = openAzkarContentDb();
    database = opened.database;
    executor = opened.executor;
    seed(executor);
  });

  afterEach(() => {
    database.close();
  });

  it('gives a Quranic dua its stored verse text, its reference, and the Quran category line', () => {
    const [card] = listDuaFavoriteCards(executor, [{ duaKey: 'quran:1:1' }], reference);
    expect(card).toEqual({
      duaKey: 'quran:1:1',
      savedKey: 'quran:1:1',
      kind: 'quran',
      preview: null,
      text: 'FIXTURE verse 1:1 — not Quran',
      quranReference: 'FIXTURE ref 1:1-1',
      category: { kind: 'quran' },
    });
  });

  it('gives a prophetic dua its title as the preview, with no text or reference', () => {
    const [card] = listDuaFavoriteCards(executor, [{ duaKey: 'hadeethenc:1' }], reference);
    expect(card).toEqual({
      duaKey: 'hadeethenc:1',
      savedKey: 'hadeethenc:1',
      kind: 'hadith',
      preview: TITLE,
      text: null,
      quranReference: null,
      category: { kind: 'hadeethenc', title: null },
    });
  });

  it('names a prophetic dua\'s category by its HadeethEnc group title', () => {
    executor.run(
      `INSERT INTO dua_groups (resource_id, id, source_category_id, title, position) VALUES (50, 4, 304, ?, 4)`,
      [GROUP_TITLE],
    );
    executor.run(`UPDATE dua_items SET group_id = 4 WHERE resource_id = 50 AND id = 10`);

    const [card] = listDuaFavoriteCards(executor, [{ duaKey: 'hadeethenc:1' }], reference);
    expect(card).toMatchObject({ category: { kind: 'hadeethenc', title: GROUP_TITLE } });
  });

  it('gives an excerpt of one hadith (origin hadith, no group) no category line', () => {
    executor.run(
      `INSERT INTO dua_items (resource_id, id, dua_key, kind, group_id, position) VALUES (50, 20, 'hadith-excerpt:1', 'sourced', NULL, 3)`,
    );
    executor.run(
      `INSERT INTO dua_sourced_texts (resource_id, item_id, origin, text_ar, text_search) VALUES (50, 20, 'hadith', 'نص تجريبي ١ — ليس ذكرًا', 'fixture')`,
    );

    const [card] = listDuaFavoriteCards(executor, [{ duaKey: 'hadith-excerpt:1' }], reference);
    expect(card).toMatchObject({ kind: 'sourced', category: null });
  });

  it('keeps the order given and skips a favourite whose row is gone', () => {
    const cards = listDuaFavoriteCards(
      executor,
      [{ duaKey: 'hadeethenc:1' }, { duaKey: 'quran:9:9' }, { duaKey: 'quran:1:1' }],
      reference,
    );
    expect(cards.map((card) => card.duaKey)).toEqual(['hadeethenc:1', 'quran:1:1']);
  });

  it('gives a null reference when the reference label cannot be built, and keeps the text', () => {
    const [card] = listDuaFavoriteCards(executor, [{ duaKey: 'quran:1:1' }], () => null);
    expect(card?.quranReference).toBeNull();
    expect(card?.text).toBe('FIXTURE verse 1:1 — not Quran');
  });
});

describe('listDuaFavoriteCards over duas v2 (ADR 0105, step 10a)', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;

  beforeEach(() => {
    const opened = openAzkarContentDb();
    database = opened.database;
    executor = opened.executor;
    seedDuasPackFixture(executor);
    seedSourcedDuaFixture(executor);
    seedQuranVerseFixtures(executor);
    seedDuasV2Fixture(executor);
  });

  afterEach(() => {
    database.close();
  });

  it('resolves a saved old key to its new item: the card opens the new key and keeps the saved one', () => {
    executor.run(`INSERT INTO dua_key_aliases (resource_id, old_key, new_key) VALUES (50, 'masnun:old-92', 'masnun:fixture-3')`);

    const [card] = listDuaFavoriteCards(executor, [{ duaKey: 'masnun:old-92' }], reference);
    expect(card).toEqual({
      duaKey: 'masnun:fixture-3',
      savedKey: 'masnun:old-92',
      kind: 'sourced',
      preview: 'FIXTURE text 92',
      text: null,
      quranReference: null,
      category: { kind: 'masnun', title: 'FIXTURE sub 2 (empty)' },
    });
  });

  it('gives an excerpt its HadeethEnc category, and skips a key in neither the items nor the aliases', () => {
    const cards = listDuaFavoriteCards(executor, [{ duaKey: 'hadeethenc:excerpt-1' }, { duaKey: 'masnun:gone' }], reference);

    expect(cards).toEqual([
      expect.objectContaining({
        duaKey: 'hadeethenc:excerpt-1',
        savedKey: 'hadeethenc:excerpt-1',
        kind: 'sourced',
        category: { kind: 'hadeethenc', title: 'FIXTURE group 1' },
      }),
    ]);
  });
});

describe('listDuaFavoriteCards over a Quran span in a Masnun or Hisn group', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;
  let userDatabase: DatabaseSync;
  let userExecutor: SqlExecutor;

  beforeEach(() => {
    const opened = openAzkarContentDb();
    database = opened.database;
    executor = opened.executor;
    seedDuasPackFixture(executor);
    seedSourcedDuaFixture(executor);
    seedQuranVerseFixtures(executor);
    seedDuasV2Fixture(executor);
    seedGroupQuranSpanFixture(executor);
    const user = openAzkarUserDb();
    userDatabase = user.database;
    userExecutor = user.executor;
  });

  afterEach(() => {
    database.close();
    userDatabase.close();
  });

  it('gives a Masnun span a Quran card with its verse text, reference and Masnun category, and opens the sourced detail', () => {
    const [card] = listDuaFavoriteCards(executor, [{ duaKey: 'masnun:fixture-span' }], reference);
    expect(card).toEqual({
      duaKey: 'masnun:fixture-span',
      savedKey: 'masnun:fixture-span',
      kind: 'quran',
      inGroup: true,
      preview: null,
      text: 'FIXTURE verse 1:1 — not Quran FIXTURE verse 1:2 — not Quran',
      quranReference: 'FIXTURE ref 1:1-2',
      category: { kind: 'masnun', title: 'FIXTURE sub 1' },
    });
  });

  it('gives a Hisn span the Hisn category of its chapter, as a Quran card that opens the sourced detail', () => {
    const [card] = listDuaFavoriteCards(executor, [{ duaKey: 'sunnah-hisn:fixture-span' }], reference);
    expect(card).toMatchObject({ kind: 'quran', inGroup: true, category: { kind: 'sunnahhisn', title: 'FIXTURE chapter 1' } });
  });

  it('keeps a whole-Quran item a plain Quran card, with no group flag', () => {
    const [card] = listDuaFavoriteCards(executor, [{ duaKey: 'quran:1:1' }], reference);
    expect(card).not.toHaveProperty('inGroup');
  });

  it('saves a span, lists it, and drops it again when toggled off', () => {
    const store = { db: userExecutor, now: () => 1_000 };
    expect(toggleDuaFavorite('masnun:fixture-span', store)).toBe(true);

    const listed = listDuaFavoriteCards(executor, listDuaFavorites({ db: userExecutor }), reference);
    expect(listed).toEqual([expect.objectContaining({ duaKey: 'masnun:fixture-span', kind: 'quran', inGroup: true })]);

    expect(toggleDuaFavorite('masnun:fixture-span', store)).toBe(false);
    expect(listDuaFavoriteCards(executor, listDuaFavorites({ db: userExecutor }), reference)).toEqual([]);
  });
});
