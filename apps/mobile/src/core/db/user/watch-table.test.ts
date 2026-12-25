import { addDatabaseChangeListener } from 'expo-sqlite';

import { CHANGE_SETTLE_MS, watchTable } from './watch-table';

jest.mock('expo-sqlite', () => ({ addDatabaseChangeListener: jest.fn() }));

const remove = jest.fn();
let emit: (tableName: string) => void;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  jest.mocked(addDatabaseChangeListener).mockImplementation((listener) => {
    emit = (tableName) => listener({ tableName } as never);
    return { remove } as never;
  });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('watchTable', () => {
  it('reads once for a burst of rows', () => {
    const onChange = jest.fn();
    watchTable('azkar_progress', onChange);

    for (let row = 0; row < 25; row += 1) {
      emit('azkar_progress');
    }
    jest.advanceTimersByTime(CHANGE_SETTLE_MS);

    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('reads again for a later write, and ignores other tables', () => {
    const onChange = jest.fn();
    watchTable('azkar_progress', onChange);

    emit('bookmarks');
    jest.advanceTimersByTime(CHANGE_SETTLE_MS);
    expect(onChange).not.toHaveBeenCalled();

    emit('azkar_progress');
    jest.advanceTimersByTime(CHANGE_SETTLE_MS);
    emit('azkar_progress');
    jest.advanceTimersByTime(CHANGE_SETTLE_MS);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('calls nothing after it is stopped, even with a change waiting', () => {
    const onChange = jest.fn();
    const stop = watchTable('azkar_progress', onChange);

    emit('azkar_progress');
    stop();
    jest.advanceTimersByTime(CHANGE_SETTLE_MS);

    expect(remove).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });
});
