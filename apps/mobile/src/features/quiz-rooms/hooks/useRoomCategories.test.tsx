import { renderHook } from '@testing-library/react-native';

import { quizCategories } from '@/features/quiz/data/content-repository';

import { useRoomCategories } from './useRoomCategories';

const mockExecutor = { name: 'FIXTURE executor' };
jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => ({ executor: mockExecutor }),
}));
jest.mock('@/features/quiz/data/content-repository', () => ({
  quizCategories: jest.fn(),
}));

const mockCategories = quizCategories as jest.MockedFunction<typeof quizCategories>;

beforeEach(() => {
  mockCategories.mockReset();
});

describe('useRoomCategories', () => {
  it('gives each quiz category its slug and name, from the content', async () => {
    mockCategories.mockReturnValue([
      { slug: 'fixture-a', name: 'فئة تجريبية أ', extra: 'dropped' },
      { slug: 'fixture-b', name: 'فئة تجريبية ب' },
    ] as unknown as ReturnType<typeof quizCategories>);
    expect((await renderHook(() => useRoomCategories())).result.current).toEqual([
      { slug: 'fixture-a', name: 'فئة تجريبية أ' },
      { slug: 'fixture-b', name: 'فئة تجريبية ب' },
    ]);
    expect(mockCategories).toHaveBeenCalledWith(mockExecutor);
  });

  it('is an empty list before the content is downloaded, and does not throw', async () => {
    mockCategories.mockImplementation(() => {
      throw new Error('FIXTURE pack not downloaded');
    });
    expect((await renderHook(() => useRoomCategories())).result.current).toEqual([]);
  });

  it('is an empty list when the content has no categories', async () => {
    mockCategories.mockReturnValue([]);
    expect((await renderHook(() => useRoomCategories())).result.current).toEqual([]);
  });

  it('reads the content once, not on every render', async () => {
    mockCategories.mockReturnValue([]);
    const hook = await renderHook(() => useRoomCategories());
    hook.rerender({});
    expect(mockCategories).toHaveBeenCalledTimes(1);
  });
});
