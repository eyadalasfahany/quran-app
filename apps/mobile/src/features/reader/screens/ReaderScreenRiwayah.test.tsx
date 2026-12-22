import { act, screen } from '@testing-library/react-native';
import { useSegments } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import ar from '@/core/i18n/locales/ar.json';
import type { SqlExecutor } from '@/core/db/sql-executor';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { usePlayerStore } from '@/features/audio/playerStore';

import { openReaderTestContent } from '../../../../jest/reader-test-db';
import { renderUi } from '../../../../jest/render-ui';
import { resetReaderSelection } from '../selection';
import { resetReaderSettingsStore, useReaderSettings } from '../settings';
import { ReaderScreen } from './ReaderScreen';

// The riwayah hooks are stubbed: the player's reciter riwayah and whether its mushaf is installed, per test.
let mockExecutor: SqlExecutor | undefined;
let mockPlayerRiwayah: string | null = null;
let mockPlayingRiwayah: string | null = null;

jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => {
    if (mockExecutor === undefined) {
      throw new Error('openContentDb is unavailable under Jest.');
    }
    return { db: {}, executor: mockExecutor };
  },
}));
jest.mock('../mushaf-offer/usePlayerRiwayahKey', () => ({ usePlayerRiwayahKey: () => mockPlayerRiwayah }));
jest.mock('../mushaf-offer/usePlayingRiwayah', () => ({ usePlayingRiwayah: () => mockPlayingRiwayah }));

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
  // The reading-time hook runs as a plain effect here: these tests render the screen outside a navigator.
  useFocusEffect: (effect: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual<typeof import('react')>('react');
    useEffect(effect, [effect]);
  },
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
}));

// The list and the Madinah container stand in for the native views; the notes are what these tests read.
jest.mock('../HafsMushafList', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { HafsMushafList: (props: { testID?: string }) => createElement(View, { testID: props.testID }) };
});
jest.mock('../components/MushafSvgContainer', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { MushafSvgContainer: () => createElement(View, { testID: 'svg-container' }) };
});
jest.mock('../ReadingList', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { ReadingList: (props: { testID?: string }) => createElement(View, { testID: props.testID }) };
});
jest.mock('@/core/mushaf-pack', () => ({
  ...jest.requireActual<typeof import('@/core/mushaf-pack')>('@/core/mushaf-pack'),
  useSvgMushafPack: () => ({ availableVersion: null, cancel: jest.fn(), download: jest.fn(), progress: 0, reader: null, sizeBytes: null, status: 'absent' }),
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

const declinedText = ar.reader.mushafOffer.noteDeclined.replace("{{name}}", ar.reader.mushafs.warsh.name);
const returnText = ar.reader.mushafOffer.noteReturn.replace("{{name}}", ar.reader.mushafs.hafs.name);

beforeEach(() => {
  storage.remove(storageKeys.readerSettings);
  storage.remove(storageKeys.readerMode);
  resetReaderSettingsStore();
  resetReaderSelection();
  usePlayerStore.getState().reset();
  jest.mocked(useSegments).mockReturnValue([] as unknown as ReturnType<typeof useSegments>);
  mockExecutor = undefined;
  mockPlayerRiwayah = null;
  mockPlayingRiwayah = null;
});

/** Starts a riwayah recitation (placeholder reciter 40, surah 2) in the player. */
function playRiwayahRecitation() {
  usePlayerStore.getState().beginLoad({ reciterId: 40, chapterId: 2, positionMs: 0, durationMs: 48_000 });
  usePlayerStore.getState().markPlaying();
}

describe('ReaderScreen with a riwayah recitation', () => {
  it('shows the declined note in Mushaf mode while a non-Hafs recitation plays with no mushaf installed', async () => {
    mockPlayerRiwayah = 'warsh';
    useReaderSettings.getState().setMode('mushaf');
    playRiwayahRecitation();
    await renderReader();
    expect(screen.getByTestId('mushaf-riwayah-note')).toBeTruthy();
    expect(screen.getByText(declinedText)).toBeTruthy();
  });

  it('shows no note in Reading mode', async () => {
    mockPlayerRiwayah = 'warsh';
    useReaderSettings.getState().setMode('reading');
    playRiwayahRecitation();
    await renderReader();
    expect(screen.queryByTestId('mushaf-riwayah-note')).toBeNull();
  });

  it('shows no note when nothing plays', async () => {
    mockPlayerRiwayah = 'warsh';
    useReaderSettings.getState().setMode('mushaf');
    await renderReader();
    expect(screen.queryByTestId('mushaf-riwayah-note')).toBeNull();
  });

  it('shows the return note when playback stops after the riwayah mushaf was shown', async () => {
    mockPlayerRiwayah = 'warsh';
    mockPlayingRiwayah = 'warsh';
    useReaderSettings.getState().setMode('mushaf');
    playRiwayahRecitation();
    await renderReader();
    expect(screen.queryByText(returnText)).toBeNull();

    await act(async () => {
      usePlayerStore.getState().markStopped();
    });
    expect(screen.getByText(returnText)).toBeTruthy();
  });
});
