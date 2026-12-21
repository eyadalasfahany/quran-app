import { toHijri } from '@/features/hijri/data/hijri-date';

import { openUserTestStore } from '../../../../jest/user-test-db';
import { clearZakatDate, readZakatDate, saveZakatDate } from './zakat-date-repository';

describe('zakat-date-repository', () => {
  let store: ReturnType<typeof openUserTestStore>;

  const db = () => {
    const executor = store.store.db;
    if (executor === undefined) {
      throw new Error('missing db');
    }
    return executor;
  };

  beforeEach(() => {
    store = openUserTestStore();
  });

  afterEach(() => {
    store.database.close();
  });

  it('saves, reads and clears the Hijri date only', async () => {
    const today = new Date(2026, 11, 21, 12, 0, 0, 0);
    await saveZakatDate(db(), today, 0);
    const saved = await readZakatDate(db());
    expect(saved).not.toBeNull();
    expect(saved?.hijri).toEqual(toHijri(today, 0));
    expect(saved?.savedAt.getTime()).toBe(today.getTime());

    const columns = store.database.prepare('PRAGMA table_info(zakat_date)').all() as { name: string }[];
    expect(columns.map((column) => column.name)).toEqual([
      'id',
      'hijri_year',
      'hijri_month',
      'hijri_day',
      'saved_at',
    ]);

    await clearZakatDate(db());
    expect(await readZakatDate(db())).toBeNull();
  });

  it('replaces the row when saved again', async () => {
    const first = new Date(2026, 11, 21, 12, 0, 0, 0);
    const second = new Date(2026, 11, 22, 12, 0, 0, 0);
    await saveZakatDate(db(), first, 0);
    await saveZakatDate(db(), second, 0);
    const saved = await readZakatDate(db());
    expect(saved?.savedAt.getTime()).toBe(second.getTime());
    expect(saved?.hijri).toEqual(toHijri(second, 0));
    expect(store.database.prepare('SELECT COUNT(*) AS c FROM zakat_date').get()).toEqual({ c: 1 });
  });
});
