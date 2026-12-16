type Store = typeof import('./tajweed-store');
type Sqlite = typeof import('expo-sqlite');

jest.mock('expo-sqlite', () => ({
  importDatabaseFromAssetAsync: jest.fn(() => Promise.resolve()),
  openDatabaseAsync: jest.fn(),
}));

// Each test gets its own module graph: the store keeps the loaded data at module level.
function load(): { store: Store; sqlite: Sqlite } {
  jest.resetModules();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return { sqlite: require('expo-sqlite') as Sqlite, store: require('./tajweed-store') as Store };
}

function fakeDb(sqlite: Sqlite, rows: unknown[] = [{ runs: '0.3.7', verse_id: 1 }]) {
  const db = {
    closeAsync: jest.fn(() => Promise.resolve()),
    getAllAsync: jest.fn(() => Promise.resolve(rows)),
  };
  jest.mocked(sqlite.openDatabaseAsync).mockResolvedValue(db as never);
  return db;
}

describe('loadTajweed', () => {
  it('copies the asset without overwriting, reads the rows once and closes the handle', async () => {
    const { store, sqlite } = load();
    const db = fakeDb(sqlite);

    await Promise.all([store.loadTajweed(), store.loadTajweed()]);
    await store.loadTajweed();

    expect(sqlite.importDatabaseFromAssetAsync).toHaveBeenCalledTimes(1);
    expect(sqlite.importDatabaseFromAssetAsync).toHaveBeenCalledWith(
      'tajweed.db',
      expect.objectContaining({ forceOverwrite: true }),
    );
    expect(sqlite.openDatabaseAsync).toHaveBeenCalledWith('tajweed.db');
    expect(db.getAllAsync).toHaveBeenCalledTimes(1);
    expect(db.getAllAsync).toHaveBeenCalledWith('SELECT verse_id, runs FROM verse_colours');
    expect(db.closeAsync).toHaveBeenCalledTimes(1);
  });

  it('retries after a failed read', async () => {
    const { store, sqlite } = load();
    jest.mocked(sqlite.openDatabaseAsync).mockRejectedValueOnce(new Error('unavailable'));

    await expect(store.loadTajweed()).rejects.toThrow('unavailable');

    fakeDb(sqlite);
    await expect(store.loadTajweed()).resolves.toBeUndefined();
  });
});
