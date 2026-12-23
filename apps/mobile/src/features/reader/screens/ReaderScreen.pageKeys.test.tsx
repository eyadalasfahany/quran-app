import { act } from '@testing-library/react-native';
import { useSegments } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { buildRiwayahGroups, type RiwayahVerse as PackVerse } from '@/core/riwayah-text';

import { openReaderTestContent } from '../../../../jest/reader-test-db';
import { renderUi } from '../../../../jest/render-ui';
import type { RiwayahRowSource } from '../reading-window';
import { resetReaderSelection } from '../selection';
import { resetReaderSettingsStore, useReaderSettings } from '../settings';
import { ReaderScreen } from './ReaderScreen';

// The page boundary (ADR 0100): the Warsh pages number their own ayahs, and the reader keeps Hafs keys. The list and the
// reading list are stood in for; their props are captured. FIXTURE placeholders, not Quran text.
// Surah 2 (Warsh): riwayah 253 and 254 split Hafs 255; riwayah 1 merges Hafs 1-2; riwayah 2 is Hafs 3.
// Pages (FIXTURE): riwayah 2:1 page 1, 2:2 page 2, 2:253 and 2:254 page 51.
let mockExecutor: SqlExecutor | undefined;
const mockSource: { source: RiwayahRowSource | undefined; font?: boolean } = { source: undefined };
const captured: {
  page?: Record<string, unknown> & { anchorVerseKey?: string; onTopAyah?: (page: number, key: string) => void };
  reading?: Record<string, unknown> & { anchorVerseKey?: string };
} = {};

function pack(surah: number, ayah: number, hafsFirst: number, hafsLast: number): PackVerse {
  return { ayah, hafsFirst, hafsLast, hafsWords: [], juz: 1, mark: ` ﴿${ayah}﴾`, page: 1, surah, text: `نص تجريبي ${surah}-${ayah}` };
}
const WARSH_SURAH_2 = [pack(2, 1, 1, 2), pack(2, 2, 3, 3), pack(2, 252, 254, 254), pack(2, 253, 255, 255), pack(2, 254, 255, 255)];
const warshSource: RiwayahRowSource = {
  face: 'FIXTURE_FACE',
  groups: (surah) => (surah === 2 ? buildRiwayahGroups(WARSH_SURAH_2) : null),
  surahAyahCount: () => null,
};

const PAGE_OF: Record<string, number> = { '2:1': 1, '2:2': 2, '2:252': 50, '2:253': 51, '2:254': 51 };
const fakeReader = {
  firstAyahOnPage: () => null,
  pageForAyah: (surah: number, ayah: number) => PAGE_OF[`${surah}:${ayah}`] ?? null,
  regionsForPage: (page: number) =>
    page === 51 ? [{ ayah: 253, surah: 2 }, { ayah: 254, surah: 2 }] : page === 1 ? [{ ayah: 1, surah: 2 }] : [],
};

jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => {
    if (mockExecutor === undefined) {
      throw new Error('openContentDb is unavailable under Jest.');
    }
    return { db: {}, executor: mockExecutor };
  },
}));
jest.mock('../riwayah-reading', () => ({
  ...jest.requireActual<typeof import('../riwayah-reading')>('../riwayah-reading'),
  useShownRiwayahText: () => ({ missingKey: null, numbering: mockSource.source, source: mockSource.font === false ? undefined : mockSource.source }),
}));
jest.mock('../mushaf-offer/usePlayerRiwayahKey', () => ({ usePlayerRiwayahKey: () => null }));
jest.mock('../mushaf-offer/usePlayingRiwayah', () => ({ usePlayingRiwayah: () => null }));
jest.mock('@/features/library/data/hooks', () => ({
  ...jest.requireActual<typeof import('@/features/library/data/hooks')>('@/features/library/data/hooks'),
  useHighlightsByVerseId: () => new Map(),
  useBookmarks: () => ({ data: [] }),
}));
jest.mock('@/features/khatma/data', () => ({
  ...jest.requireActual<typeof import('@/features/khatma/data')>('@/features/khatma/data'),
  useActivePlans: () => ({ data: [] }),
  useKhatmaMarkerVerseId: () => null,
}));
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));
jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useSegments: jest.fn(() => []),
  useFocusEffect: (effect: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual<typeof import('react')>('react');
    useEffect(effect, [effect]);
  },
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
}));
jest.mock('../HafsMushafList', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { HafsMushafList: (props: { testID?: string }) => createElement(View, { testID: props.testID }) };
});
jest.mock('../components/MushafSvgContainer', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    MushafSvgContainer: (props: Record<string, unknown>) => {
      captured.page = props as typeof captured.page;
      return createElement(View, { testID: 'svg-container' });
    },
  };
});
jest.mock('../ReadingList', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    ReadingList: (props: Record<string, unknown> & { testID?: string }) => {
      captured.reading = props as typeof captured.reading;
      return createElement(View, { testID: props.testID });
    },
  };
});
jest.mock('@/core/mushaf-pack', () => ({
  ...jest.requireActual<typeof import('@/core/mushaf-pack')>('@/core/mushaf-pack'),
  useSvgMushafPack: () => ({ availableVersion: 1, cancel: jest.fn(), download: jest.fn(), progress: 0, reader: fakeReader, sizeBytes: null, status: 'installed' }),
}));

const metrics = { frame: { height: 844, width: 390, x: 0, y: 0 }, insets: { bottom: 34, left: 0, right: 0, top: 59 } };

async function renderReader(verseKey = '2:255') {
  const { executor } = await openReaderTestContent();
  mockExecutor = executor;
  await renderUi(
    <SafeAreaProvider initialMetrics={metrics}>
      <ReaderScreen verseKey={verseKey} />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  storage.remove(storageKeys.readerSettings);
  storage.remove(storageKeys.readerLastVerseKey);
  storage.remove(storageKeys.readerLastPage);
  storage.remove(storageKeys.readerMode);
  resetReaderSettingsStore();
  resetReaderSelection();
  jest.mocked(useSegments).mockReturnValue([] as unknown as ReturnType<typeof useSegments>);
  mockExecutor = undefined;
  mockSource.source = warshSource;
  mockSource.font = true;
  captured.page = undefined;
  captured.reading = undefined;
});

describe('ReaderScreen page keys on a riwayah page (ADR 0100)', () => {
  it('a Warsh page scrolled to 2:254 saves the Hafs ayah 2:255, and switching to Reading opens that row', async () => {
    useReaderSettings.getState().setMushaf('warsh');
    useReaderSettings.getState().setMode('mushaf');
    await renderReader('2:255');
    expect(captured.page?.anchorVerseKey).toBe('2:253');
    await act(async () => {
      captured.page?.onTopAyah?.(51, '2:254');
    });
    await act(async () => {
      useReaderSettings.getState().setMode('reading');
    });
    expect(captured.reading?.anchorVerseKey).toBe('2:255');
  });

  it('opening Hafs 2:255 from a bookmark opens the Warsh page that holds 2:253', async () => {
    useReaderSettings.getState().setMushaf('warsh');
    useReaderSettings.getState().setMode('mushaf');
    await renderReader('2:255');
    expect(captured.page?.anchorVerseKey).toBe('2:253');
  });

  it('a scroll inside a split does not change the list anchor', async () => {
    useReaderSettings.getState().setMushaf('warsh');
    useReaderSettings.getState().setMode('mushaf');
    await renderReader('2:255');
    const before = captured.page?.anchorVerseKey;
    await act(async () => {
      captured.page?.onTopAyah?.(51, '2:253');
    });
    expect(captured.page?.anchorVerseKey).toBe(before);
    await act(async () => {
      captured.page?.onTopAyah?.(51, '2:254');
    });
    expect(captured.page?.anchorVerseKey).toBe(before);
  });

  it('a scroll inside a merge does not change the list anchor, and a move to another group does', async () => {
    useReaderSettings.getState().setMushaf('warsh');
    useReaderSettings.getState().setMode('mushaf');
    await renderReader('2:2');
    expect(captured.page?.anchorVerseKey).toBe('2:1');
    await act(async () => {
      captured.page?.onTopAyah?.(1, '2:1');
    });
    expect(captured.page?.anchorVerseKey).toBe('2:1');
    await act(async () => {
      captured.page?.onTopAyah?.(51, '2:254');
    });
    // Hafs 2:255 is another group than Hafs 2:3: the list is given the page the riwayah reported.
    expect(captured.page?.anchorVerseKey).toBe('2:254');
  });

  it('with the text not ready, the page keys pass through unchanged, as before', async () => {
    mockSource.source = undefined;
    useReaderSettings.getState().setMushaf('warsh');
    useReaderSettings.getState().setMode('mushaf');
    await renderReader('2:255');
    expect(captured.page?.anchorVerseKey).toBe('2:255');
    await act(async () => {
      captured.page?.onTopAyah?.(51, '2:254');
    });
    await act(async () => {
      useReaderSettings.getState().setMode('reading');
    });
    expect(captured.reading?.anchorVerseKey).toBe('2:254');
  });

  it('opens on the linked page while the font is still loading, so the page never jumps when it lands', async () => {
    mockSource.font = false;
    useReaderSettings.getState().setMushaf('warsh');
    useReaderSettings.getState().setMode('mushaf');
    await renderReader('2:255');
    expect(captured.page?.anchorVerseKey).toBe('2:253');
  });

  it('a download that ends while the page is open does not move the page; the next scroll is linked', async () => {
    mockSource.source = undefined;
    useReaderSettings.getState().setMushaf('warsh');
    useReaderSettings.getState().setMode('mushaf');
    await renderReader('2:255');
    await act(async () => {
      captured.page?.onTopAyah?.(51, '2:253');
    });
    expect(captured.page?.anchorVerseKey).toBe('2:253');
    // The text lands: any later render of the open reader reads the links.
    mockSource.source = warshSource;
    await act(async () => {
      useReaderSettings.getState().setFontScale(1.1);
    });
    expect(captured.page?.anchorVerseKey).toBe('2:253');
    await act(async () => {
      captured.page?.onTopAyah?.(51, '2:254');
    });
    await act(async () => {
      useReaderSettings.getState().setMode('reading');
    });
    expect(captured.reading?.anchorVerseKey).toBe('2:255');
  });

  it('a Hafs page keeps the Hafs key and passes it to the Reading list unchanged', async () => {
    mockSource.source = undefined;
    useReaderSettings.getState().setMushaf('hafs');
    useReaderSettings.getState().setMode('reading');
    await renderReader('2:255');
    expect(captured.reading?.anchorVerseKey).toBe('2:255');
  });
});
