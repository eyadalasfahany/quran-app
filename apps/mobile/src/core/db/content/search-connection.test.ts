jest.unmock('@/core/db/content/search-connection');
jest.mock('./open', () => ({ CONTENT_DATABASE: 'content.db' }));

const mockOpenDatabaseAsync = jest.fn();

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: (...args: unknown[]) => mockOpenDatabaseAsync(...args),
}));

type ReadModule = typeof import('./search-connection');

function fakeDatabase(rows: unknown[] = [{ id: 1 }]) {
  return {
    execAsync: jest.fn(async () => undefined),
    getAllAsync: jest.fn(async () => rows),
  };
}

let read: ReadModule['readContentAsync'];

beforeEach(() => {
  // A fresh module per test: the background connection is kept at module level.
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- isolateModules needs a fresh require per test
    read = (require('./search-connection') as ReadModule).readContentAsync;
  });
  mockOpenDatabaseAsync.mockReset();
});

describe('readContentAsync', () => {
  it('opens its own connection to content.db once, set read-only, and reuses it', async () => {
    const db = fakeDatabase();
    mockOpenDatabaseAsync.mockResolvedValue(db);

    await expect(read('SELECT 1 AS id', [7])).resolves.toEqual([{ id: 1 }]);
    await read('SELECT 2');

    expect(mockOpenDatabaseAsync).toHaveBeenCalledTimes(1);
    expect(mockOpenDatabaseAsync).toHaveBeenCalledWith('content.db', { useNewConnection: true });
    expect(db.execAsync).toHaveBeenCalledWith('PRAGMA query_only = ON');
    expect(db.getAllAsync).toHaveBeenNthCalledWith(1, 'SELECT 1 AS id', [7]);
    expect(db.getAllAsync).toHaveBeenNthCalledWith(2, 'SELECT 2', []);
  });

  it('rejects when the open fails, and tries again on the next call', async () => {
    mockOpenDatabaseAsync.mockRejectedValueOnce(new Error('locked'));
    mockOpenDatabaseAsync.mockResolvedValueOnce(fakeDatabase([{ id: 9 }]));

    await expect(read('SELECT 1')).rejects.toThrow('locked');
    await expect(read('SELECT 1')).resolves.toEqual([{ id: 9 }]);
    expect(mockOpenDatabaseAsync).toHaveBeenCalledTimes(2);
  });
});
