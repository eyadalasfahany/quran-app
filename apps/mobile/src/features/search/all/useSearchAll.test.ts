import { act, renderHook, waitFor } from '@testing-library/react-native';

import { useAzkarAvailable } from '@/features/azkar/data/hooks';
import { useDuasAvailable } from '@/features/duas/data/hooks';
import { useHadithAvailable } from '@/features/hadith/hooks/hooks';
import { useNamesAvailable } from '@/features/names/data/hooks';
import { useSeerahAvailable } from '@/features/seerah/hooks/hooks';

import { buildSearchAllTasks } from './searchAllTasks';
import { useSearchAll, type SearchAllState } from './useSearchAll';
import type { GroupTask, SearchAllGroup } from './searchAll';

jest.mock('@/core/i18n', () => ({ useLocale: () => 'ar' }));
// The real `t` is stable per language; the mock must be too, or the effect would re-run on every render.
jest.mock('react-i18next', () => {
  const t = (key: string) => key;
  return { useTranslation: () => ({ t }) };
});
jest.mock('@/core/db/content/open', () => ({ openContentDb: () => ({ executor: null }) }));
jest.mock('@/features/azkar/data/hooks', () => ({ useAzkarAvailable: jest.fn(() => false) }));
jest.mock('@/features/duas/data/hooks', () => ({ useDuasAvailable: jest.fn(() => false) }));
jest.mock('@/features/hadith/hooks/hooks', () => ({ useHadithAvailable: jest.fn(() => false) }));
jest.mock('@/features/names/data/hooks', () => ({ useNamesAvailable: jest.fn(() => false) }));
jest.mock('@/features/seerah/hooks/hooks', () => ({ useSeerahAvailable: jest.fn(() => false) }));
jest.mock('@/core/layout/useListenInTabBar', () => ({ useListenHref: () => '/listen' }));
jest.mock('@/features/hadith/data/search', () => ({ readHadithHitRows: jest.fn(async () => []) }));
jest.mock('./guideIndex', () => ({ ensureGuideIndex: jest.fn(async () => ({ entries: [] })) }));
jest.mock('./searchAllTasks', () => ({ buildSearchAllTasks: jest.fn() }));

const mockBuild = buildSearchAllTasks as jest.Mock;

function group(id: SearchAllGroup['id']): SearchAllGroup {
  return { id, hits: [{ kind: 'text', key: `${id}-1`, snippet: { text: id, highlight: null }, arabic: false, href: '/x' }], more: false };
}

/** A task that answers when the test releases it. */
function gate(id: SearchAllGroup['id']) {
  let release!: () => void;
  const open = new Promise<void>((resolve) => {
    release = resolve;
  });
  const task: GroupTask = { id, run: async () => (await open, [group(id)]) };
  return { task, release };
}

beforeEach(() => {
  mockBuild.mockReset();
  jest.mocked(useAzkarAvailable).mockReturnValue(false);
  jest.mocked(useHadithAvailable).mockReturnValue(false);
  jest.mocked(useDuasAvailable).mockReturnValue(false);
  jest.mocked(useNamesAvailable).mockReturnValue(false);
  jest.mocked(useSeerahAvailable).mockReturnValue(false);
});

describe('useSearchAll', () => {
  it('is empty and not pending with no query, and runs no section', async () => {
    const hook = await renderHook(() => useSearchAll('', true));

    expect(hook.result.current).toEqual({ groups: [], pending: false });
    expect(mockBuild).not.toHaveBeenCalled();
  });

  it('publishes sections in their fixed order, even when they answer late', async () => {
    const places = gate('places');
    const quran = gate('quran');
    mockBuild.mockReturnValue([places.task, quran.task]);
    const hook = await renderHook(() => useSearchAll('حج', true));

    await act(async () => {
      quran.release();
      await Promise.resolve();
    });
    await act(async () => {
      places.release();
    });

    await waitFor(() => expect(hook.result.current.pending).toBe(false));
    expect(hook.result.current.groups.map((item) => item.id)).toEqual(['places', 'quran']);
  });

  it('leaves out a section that fails, and still shows the others', async () => {
    const failing: GroupTask = { id: 'hadith', run: async () => Promise.reject(new Error('boom')) };
    const ok: GroupTask = { id: 'guides', run: async () => [group('guides')] };
    mockBuild.mockReturnValue([failing, ok]);
    const hook = await renderHook(() => useSearchAll('حج', true));

    await waitFor(() => expect(hook.result.current.pending).toBe(false));
    expect(hook.result.current.groups.map((item) => item.id)).toEqual(['guides']);
  });

  it('drops the sections of a query that was replaced, so the newest query wins', async () => {
    const old = gate('places');
    const fresh = gate('places');
    mockBuild.mockReturnValueOnce([old.task]).mockReturnValueOnce([fresh.task]);
    const hook = await renderHook<SearchAllState, { query: string }>(({ query }) => useSearchAll(query, true), {
      initialProps: { query: 'حج' },
    });

    await hook.rerender({ query: 'عرفات' });
    await act(async () => {
      fresh.release();
    });
    await act(async () => {
      old.release();
    });

    await waitFor(() => expect(hook.result.current.pending).toBe(false));
    expect(hook.result.current.groups).toHaveLength(1);
    expect(mockBuild).toHaveBeenCalledTimes(2);
  });

  it('keeps the previous groups until the first section of the new query answers', async () => {
    const first: GroupTask = { id: 'places', run: async () => [group('places')] };
    const second = gate('places');
    mockBuild.mockReturnValueOnce([first]).mockReturnValueOnce([second.task]);
    const hook = await renderHook<SearchAllState, { query: string }>(({ query }) => useSearchAll(query, true), {
      initialProps: { query: 'حج' },
    });
    await waitFor(() => expect(hook.result.current.groups).toHaveLength(1));

    await hook.rerender({ query: 'عرفات' });

    expect(hook.result.current.groups).toHaveLength(1);
    expect(hook.result.current.pending).toBe(true);
    await act(async () => {
      second.release();
    });
  });
});
