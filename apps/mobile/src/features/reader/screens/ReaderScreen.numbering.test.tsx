import { act } from '@testing-library/react-native';
import { router, useSegments } from 'expo-router';
import { Dimensions } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { storage, storageKeys } from '@/core/storage/mmkv';

import { openReaderTestContent } from '../../../../jest/reader-test-db';
import { renderUi } from '../../../../jest/render-ui';
import { resetReaderSelection, useReaderSelection } from '../selection';
import { resetReaderSettingsStore, useReaderSettings } from '../settings';
import { ReaderScreen } from './ReaderScreen';

// The numbering of a tap (ADR 0100): a riwayah page tap carries the riwayah's own ayah number; a Reading tap carries a Hafs
// key with the shown riwayah. The list and the page are stood in for, and the props they get are captured here.
let mockExecutor: SqlExecutor | undefined;
const captured: { page?: Record<string, (key: string) => void>; reading?: Record<string, (key: string) => void> } = {};

jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => {
    if (mockExecutor === undefined) {
      throw new Error('openContentDb is unavailable under Jest.');
    }
    return { db: {}, executor: mockExecutor };
  },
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
    MushafSvgContainer: (props: Record<string, (key: string) => void>) => {
      captured.page = props;
      return createElement(View, { testID: 'svg-container' });
    },
  };
});
jest.mock('../ReadingList', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    ReadingList: (props: Record<string, unknown> & { testID?: string }) => {
      captured.reading = props as Record<string, (key: string) => void>;
      return createElement(View, { testID: props.testID });
    },
  };
});
// The Warsh page is installed, so the page taps draw the mushaf pages.
jest.mock('@/core/mushaf-pack', () => ({
  ...jest.requireActual<typeof import('@/core/mushaf-pack')>('@/core/mushaf-pack'),
  useSvgMushafPack: () => ({ availableVersion: 1, cancel: jest.fn(), download: jest.fn(), progress: 0, reader: null, sizeBytes: null, status: 'installed' }),
}));

const metrics = { frame: { height: 844, width: 390, x: 0, y: 0 }, insets: { bottom: 34, left: 0, right: 0, top: 59 } };

async function renderReader() {
  const { executor } = await openReaderTestContent();
  mockExecutor = executor;
  await renderUi(
    <SafeAreaProvider initialMetrics={metrics}>
      <ReaderScreen verseKey="2:255" />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  storage.remove(storageKeys.readerSettings);
  storage.remove(storageKeys.readerMode);
  resetReaderSettingsStore();
  resetReaderSelection();
  jest.mocked(useSegments).mockReturnValue([] as unknown as ReturnType<typeof useSegments>);
  jest.mocked(router.push).mockClear();
  mockExecutor = undefined;
  captured.page = undefined;
  captured.reading = undefined;
});

describe('ReaderScreen tap numbering (ADR 0100)', () => {
  it('a page tap on the Warsh page carries the riwayah number, its riwayah, and opens the riwayah numbering', async () => {
    useReaderSettings.getState().setMushaf('warsh');
    useReaderSettings.getState().setMode('mushaf');
    await renderReader();
    expect(captured.page).toBeDefined();
    await act(async () => {
      captured.page?.onOpenAyahActions?.('2:255');
    });
    expect(useReaderSelection.getState()).toMatchObject({ numbering: 'riwayah', riwayah: 'warsh', verseKey: '2:255' });
    expect(router.push).toHaveBeenLastCalledWith('/ayah/2:255?riwayah=warsh');
  });

  it.each([
    [834, 1194],
    [1194, 834],
  ])('a tap opens the ayah sheet on an iPad window too, %s × %s (ADR 0146)', async (width, height) => {
    const before = Dimensions.get('window');
    Dimensions.set({ window: { fontScale: 1, height, scale: 1, width } });
    try {
      useReaderSettings.getState().setMode('mushaf');
      await renderReader();
      await act(async () => {
        captured.page?.onOpenAyahActions?.('2:255');
      });
      expect(router.push).toHaveBeenLastCalledWith('/ayah/2:255');
    } finally {
      Dimensions.set({ window: before });
    }
  });

  it('a Reading tap with Warsh shown carries a Hafs key with the Warsh riwayah and the Hafs numbering', async () => {
    useReaderSettings.getState().setMushaf('warsh');
    useReaderSettings.getState().setMode('reading');
    await renderReader();
    expect(captured.reading).toBeDefined();
    await act(async () => {
      captured.reading?.onOpenAyahActions?.('2:255');
    });
    expect(useReaderSelection.getState()).toMatchObject({ numbering: 'hafs', riwayah: 'warsh', verseKey: '2:255' });
    expect(router.push).toHaveBeenLastCalledWith('/ayah/2:255?riwayah=warsh&numbering=hafs');
  });

  it('a Reading tap with Hafs shown opens the Hafs ayah with no riwayah', async () => {
    useReaderSettings.getState().setMushaf('hafs');
    useReaderSettings.getState().setMode('reading');
    await renderReader();
    await act(async () => {
      captured.reading?.onOpenAyahActions?.('2:255');
    });
    expect(useReaderSelection.getState()).toMatchObject({ numbering: 'hafs', riwayah: 'hafs', verseKey: '2:255' });
    expect(router.push).toHaveBeenLastCalledWith('/ayah/2:255');
  });
});
