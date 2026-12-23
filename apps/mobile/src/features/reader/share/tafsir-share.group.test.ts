import type { TFunction } from 'i18next';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { openReaderTestContent } from '../../../../jest/reader-test-db';
import { loadSelectedTafsirShare } from './tafsir-share';

// FIXTURE passages, not tafsir text: one for Hafs 1:2 and one for 1:3 (a riwayah group of both).
const FIRST = '<p>FIXTURE tafsir A - not a tafsir</p>';
const SECOND = '<p>FIXTURE tafsir B - not a tafsir</p>';

async function tafsirDb(): Promise<SqlExecutor> {
  const { executor } = await openReaderTestContent();
  executor.run(
    `INSERT INTO installed_resources (resource_id, "group", version, sha256, last_checked_at, change_cursor)
     VALUES (16, 'tafsirs', 1, 'sha', 0, NULL)`,
  );
  executor.run(`INSERT INTO tafsir_entries (resource_id, group_tafsir_id, first_verse_id, last_verse_id, html) VALUES (16, 1, 2, 2, ?)`, [FIRST]);
  executor.run(`INSERT INTO tafsir_entries (resource_id, group_tafsir_id, first_verse_id, last_verse_id, html) VALUES (16, 2, 3, 3, ?)`, [SECOND]);
  return executor;
}

// The label function: the test reads the keys, not the translations.
const t = ((key: string) => key) as unknown as TFunction;

describe('loadSelectedTafsirShare for a riwayah group (ADR 0100)', () => {
  it('shares the tafsir of every Hafs ayah of the group, one after the other, under the riwayah text', async () => {
    const db = await tafsirDb();
    const share = loadSelectedTafsirShare(db, {
      ayahText: 'FIXTURE riwayah text',
      fallbackName: 'FIXTURE name',
      hafsKeys: ['1:2', '1:3'],
      locale: 'en',
      t,
      tafsirId: 16,
      verseId: 2,
      verseKey: '1:2',
      verseNumber: 2,
    });
    expect(share?.message.startsWith('FIXTURE riwayah text\n\n')).toBe(true);
    expect(share?.message).toContain('FIXTURE tafsir A - not a tafsir');
    expect(share?.message).toContain('FIXTURE tafsir B - not a tafsir');
    expect(share?.message.indexOf('tafsir A')).toBeLessThan(share?.message.indexOf('tafsir B') ?? 0);
  });

  it('shares only the ayah itself when no group is given (the Hafs share is unchanged)', async () => {
    const db = await tafsirDb();
    const share = loadSelectedTafsirShare(db, {
      ayahText: 'FIXTURE ayah',
      fallbackName: 'FIXTURE name',
      locale: 'en',
      t,
      tafsirId: 16,
      verseId: 2,
      verseKey: '1:2',
      verseNumber: 2,
    });
    expect(share?.message).toContain('FIXTURE tafsir A - not a tafsir');
    expect(share?.message).not.toContain('tafsir B');
  });
});
