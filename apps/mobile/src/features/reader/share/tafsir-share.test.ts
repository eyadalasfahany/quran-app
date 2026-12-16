import type { SqlExecutor } from '@/core/db/sql-executor';
import { formatNumber, getLocale, i18n, type Locale } from '@/core/i18n';

import { openReaderTestContent } from '../../../../jest/reader-test-db';

import { ayahShareWithTafsir, loadSelectedTafsirShare, tafsirPlainText } from './tafsir-share';

const AYAH = 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ ﴿٢﴾\nالفاتحة · الآية ٢';

function locale(): Locale {
  return getLocale() === 'en' ? 'en' : 'ar';
}

describe('tafsirPlainText', () => {
  it('drops tags and keeps the words', () => {
    expect(tafsirPlainText('<p>الذين يؤمنون بالغيب</p>')).toBe('الذين يؤمنون بالغيب');
    expect(tafsirPlainText('<p>أول</p><p>ثان</p>')).toBe('أول\nثان');
    expect(tafsirPlainText('قال <b>الله</b>')).toBe('قال الله');
    expect(tafsirPlainText('قال<br>تعالى')).toBe('قال\nتعالى');
    expect(tafsirPlainText('أ &amp; ب')).toBe('أ & ب');
  });

  it('keeps quote marks that are part of the passage', () => {
    expect(tafsirPlainText('<p>قال {الحمد} ﴿١﴾</p>')).toBe('قال {الحمد} ﴿١﴾');
  });

  it('is empty when the passage has no words', () => {
    expect(tafsirPlainText('<p></p>')).toBe('');
  });
});

describe('ayahShareWithTafsir', () => {
  it('leaves the ayah text as the start of the message', () => {
    const message = ayahShareWithTafsir(AYAH, 'التفسير الميسر', 'يغطي هذا المقطع الآية ٢', 'الحمد لله');

    expect(message.startsWith(AYAH)).toBe(true);
    expect(message).toBe(`${AYAH}\n\nالتفسير الميسر\nيغطي هذا المقطع الآية ٢\nالحمد لله`);
    const encoder = new TextEncoder();
    expect([...encoder.encode(message.slice(0, AYAH.length))]).toEqual([...encoder.encode(AYAH)]);
  });
});

describe('loadSelectedTafsirShare', () => {
  let db: SqlExecutor;

  beforeAll(async () => {
    db = (await openReaderTestContent()).executor;
    db.run(
      `INSERT INTO installed_resources (resource_id, "group", version, sha256, last_checked_at, change_cursor, name, name_ar)
       VALUES (16, 'tafsirs', 1, 'sha', 0, NULL, 'Al-Muyassar', 'التفسير الميسر')`,
    );
    db.run(
      `INSERT INTO tafsir_entries (resource_id, group_tafsir_id, first_verse_id, last_verse_id, html)
       VALUES (16, 1, 2, 2, '<p>الحمد لله رب العالمين</p>')`,
    );
  });

  const input = () => ({
    ayahText: AYAH,
    fallbackName: 'تفسير 16',
    locale: locale(),
    t: i18n.t,
    tafsirId: 16,
    verseId: 2,
    verseKey: '1:2' as string | null,
    verseNumber: 2,
  });

  it('shares the installed selected tafsir after the ayah', () => {
    const share = loadSelectedTafsirShare(db, input());
    const name = locale() === 'en' ? 'Al-Muyassar' : 'التفسير الميسر';

    expect(share?.name).toBe(name);
    expect(share?.message.startsWith(AYAH)).toBe(true);
    expect(share?.message).toContain('الحمد لله رب العالمين');
    expect(share?.message).toContain(
      i18n.t('reader.tafsir.coverageOne', { ayah: formatNumber(2, locale()) }),
    );
  });

  it('is missing when the tafsir is not installed', () => {
    expect(loadSelectedTafsirShare(db, { ...input(), tafsirId: 99 })).toBeNull();
  });

  it('is missing when this ayah has no passage', () => {
    expect(loadSelectedTafsirShare(db, { ...input(), verseId: 1, verseKey: '1:1', verseNumber: 1 })).toBeNull();
  });
});
