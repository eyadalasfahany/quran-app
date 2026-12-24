import { renderHook } from '@testing-library/react-native';

import { getVerse } from '@/core/db/content/verses';

import { useDuaAyah, WINNER_DUA_KEY } from './useDuaAyah';

const mockExecutor = { name: 'FIXTURE executor' };
jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => ({ executor: mockExecutor }),
}));
jest.mock('@/core/db/content/verses', () => ({
  getVerse: jest.fn(),
}));

const mockGetVerse = getVerse as jest.MockedFunction<typeof getVerse>;

// The stored text is a placeholder: the hook reads the app's own content and never holds Quran text itself.
const PLACEHOLDER = 'نص تجريبي ١ — ليس آية';

beforeEach(() => {
  mockGetVerse.mockReset();
});

describe('useDuaAyah', () => {
  it('asks the content for the winner\u0027s ayah by its key, and returns its stored text', async () => {
    mockGetVerse.mockReturnValue({ textUthmani: PLACEHOLDER } as ReturnType<typeof getVerse>);
    expect((await renderHook(() => useDuaAyah())).result.current).toBe(PLACEHOLDER);
    expect(mockGetVerse).toHaveBeenCalledWith(mockExecutor, WINNER_DUA_KEY);
  });

  it('uses the key of Ta-Ha 114', async () => {
    expect(WINNER_DUA_KEY).toBe('20:114');
  });

  it('is null when the content has no such verse yet', async () => {
    mockGetVerse.mockReturnValue(undefined);
    expect((await renderHook(() => useDuaAyah())).result.current).toBeNull();
  });

  it('is null, and does not throw, when the content is not there', async () => {
    mockGetVerse.mockImplementation(() => {
      throw new Error('FIXTURE content not downloaded');
    });
    expect((await renderHook(() => useDuaAyah())).result.current).toBeNull();
  });

  it('reads the content once, not on every render', async () => {
    mockGetVerse.mockReturnValue({ textUthmani: PLACEHOLDER } as ReturnType<typeof getVerse>);
    const hook = await renderHook(() => useDuaAyah());
    hook.rerender({});
    hook.rerender({});
    expect(mockGetVerse).toHaveBeenCalledTimes(1);
  });
});
