import { act, fireEvent } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { useSegments } from 'expo-router';
import { Dimensions } from 'react-native';
import { usePinchGesture } from 'react-native-gesture-handler';
import { SafeAreaInsetsContext, SafeAreaProvider } from 'react-native-safe-area-context';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { formatNumber } from '@/core/i18n';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { ThemeProvider, themes } from '@/core/theme';
import { usePlayerStore } from '@/features/audio/playerStore';
import type { KhatmaPlan } from '@/features/khatma/data';
import { pageForVerse } from '@/features/reader/anchor/page';
import type { Bookmark } from '@/features/library/data';
import * as repository from '@/features/library/data/repository';
import { getVerseByKey, verseKeyToId } from '../data/verses';
import * as readingAnchor from '../anchor/reading-anchor';
import { resetReaderSelection, useReaderSelection } from '../selection';

import { openReaderTestContent } from '../../../../jest/reader-test-db';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { resetReaderSettingsStore, useReaderSettings } from '../settings';
import { useKhatmaOrigin } from '../khatma-origin';
import { MIN_PAGE_MS } from '@/features/rewards/recording/page-turns';
import { activityBuffer } from '@/features/rewards/recording/buffer';
import { BRIEF_PLACE_MS, ReaderScreen } from './ReaderScreen';

// Only the tests that need content open it, so the others keep rendering the reader shell alone.
let mockExecutor: SqlExecutor | undefined;

// The user database is not open under Jest, so the screen's highlight and bookmark hooks are stubbed here.
let mockBookmarks: Bookmark[] = [];
let mockHighlights: ReadonlyMap<number, 'gold' | 'green' | 'blue' | 'rose'> = new Map();
jest.mock('@/features/library/data/hooks', () => ({
  ...jest.requireActual<typeof import('@/features/library/data/hooks')>('@/features/library/data/hooks'),
  useHighlightsByVerseId: () => mockHighlights,
  useBookmarks: () => ({ data: mockBookmarks }),
}));

// The active khatmas, and the plan id each marker lookup asked for.
let mockActivePlans: KhatmaPlan[] = [];
const mockMarkerPlanIds: (string | null | undefined)[] = [];
jest.mock('@/features/khatma/data', () => ({
  ...jest.requireActual<typeof import('@/features/khatma/data')>('@/features/khatma/data'),
  useActivePlans: () => ({ data: mockActivePlans }),
  useKhatmaMarkerVerseId: (planId: string | null | undefined) => {
    mockMarkerPlanIds.push(planId);
    return null;
  },
}));

// The Mushaf list stands in for FlashList, which doesn't report visible pages under Jest; a test reports
// them through the props it was given.
let mockMushafProps:
  | {
      anchorVerseKey: string;
      contentBottomInset?: number;
      highlightsByVerseId?: ReadonlyMap<number, string>;
      onOpenAyahActions?: (verseKey: string) => void;
      onSelectVerseKey?: (verseKey: string) => void;
      placeVerseKey?: string | null;
      topInset?: number;
      onVisiblePage?: (page: number, verseKey: string) => void;
      onTopAyah?: (page: number, verseKey: string) => void;
      onUserScrollStart?: () => void;
      onTapPage?: () => void;
    }
  | undefined;
jest.mock('../HafsMushafList', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    HafsMushafList: (props: NonNullable<typeof mockMushafProps> & { testID?: string; topInset?: number }) => {
      mockMushafProps = props;
      return createElement(View, { style: { paddingTop: props.topInset }, testID: props.testID });
    },
  };
});
// The Madinah container stands in: its list and card are tested alone. The pack's state is set per test.
type MockContainerProps = {
  mushafKey: string;
  zoom?: number;
  onReadNow?: () => void;
  anchorVerseKey: string;
  onTopAyah?: (page: number, verseKey: string) => void;
  onUserScrollStart?: () => void;
  onTapPage?: () => void;
};
let mockContainerProps: MockContainerProps | undefined;
jest.mock('../components/MushafSvgContainer', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    MushafSvgContainer: (props: MockContainerProps & { testID?: string }) => {
      mockContainerProps = props;
      return createElement(View, { testID: 'svg-container' });
    },
  };
});

// The Mushaf pinch is the real gesture; a test drives the callbacks the screen hands it.
jest.mock('react-native-gesture-handler', () => {
  const actual = jest.requireActual<typeof import('react-native-gesture-handler')>('react-native-gesture-handler');
  return { ...actual, usePinchGesture: jest.fn(actual.usePinchGesture) };
});

// A pinch on the Mushaf from its start to the given scale.
async function pinchMushaf(scale: number) {
  const config = jest.mocked(usePinchGesture).mock.lastCall?.[0];
  if (config?.onActivate === undefined || typeof config.onUpdate !== 'function') {
    throw new Error('the Mushaf has no pinch');
  }
  const { onActivate, onUpdate } = config;
  await act(async () => {
    onActivate({} as never);
    onUpdate({ scale } as never);
  });
}

// The pack's manifest entry and install state, per test; absent in the manifest by default (the Hafs list shows).
let mockSvgPack: { availableVersion: number | null; reader: unknown; status: string } = {
  availableVersion: null,
  reader: null,
  status: 'absent',
};
jest.mock('@/core/mushaf-pack', () => ({
  ...jest.requireActual<typeof import('@/core/mushaf-pack')>('@/core/mushaf-pack'),
  useSvgMushafPack: () => ({ cancel: jest.fn(), download: jest.fn(), progress: 0, sizeBytes: null, ...mockSvgPack }),
}));

// The reading list stands in for FlashList's scroll-to-anchor, which Jest can't run; the props it was given are checked.
let mockReadingProps:
  | {
      anchorVerseKey?: string;
      contentBottomInset?: number;
      onOpenAyahActions?: (verseKey: string) => void;
      onOpenTafsir?: (verseKey: string) => void;
      onSelectVerseKey?: (verseKey: string) => void;
      onUserScrollStart?: () => void;
      onVisibleVerseKey?: (verseKey: string) => void;
      placeVerseKey?: string | null;
      showInlineTafsir?: boolean;
      testID?: string;
    }
  | undefined;
jest.mock('../ReadingList', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    ReadingList: (props: NonNullable<typeof mockReadingProps>) => {
      mockReadingProps = props;
      return createElement(View, { testID: props.testID });
    },
  };
});
jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => {
    if (mockExecutor === undefined) {
      throw new Error('openContentDb is unavailable under Jest.');
    }
    return { db: {}, executor: mockExecutor };
  },
}));

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));

const mockRouterPush = jest.fn();
jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useSegments: jest.fn(() => []),
  // The reading-time hook runs as a plain effect here: these tests render the screen outside a navigator.
  useFocusEffect: (effect: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual<typeof import('react')>('react');
    useEffect(effect, [effect]);
  },
  router: {
    back: jest.fn(),
    canGoBack: jest.fn(() => true),
    push: (...args: unknown[]) => mockRouterPush(...args),
    replace: jest.fn(),
  },
}));

// The app root provides the insets; the toolbar clears the top inset itself, so the screen adds none.
const metrics = { frame: { height: 844, width: 390, x: 0, y: 0 }, insets: { bottom: 34, left: 0, right: 0, top: 59 } };

function reader(verseKey = '2:255', khatmaPlanId: string | null = null) {
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      <ReaderScreen khatmaPlanId={khatmaPlanId} verseKey={verseKey} />
    </SafeAreaProvider>
  );
}

// Mushaf opens with its controls hidden (ADR 0104); a tap on the page shows them.
async function showControls() {
  const tap = mockMushafProps?.onTapPage ?? mockContainerProps?.onTapPage;
  await act(async () => {
    tap?.();
  });
}

describe('ReaderScreen', () => {
  beforeEach(() => {
    storage.remove(storageKeys.readerSettings);
    storage.remove(storageKeys.readerLastVerseKey);
    storage.remove(storageKeys.readerLastPage);
    storage.remove(storageKeys.readerMode);
    resetReaderSettingsStore();
    resetReaderSelection();
    jest.mocked(useSegments).mockReturnValue([] as unknown as ReturnType<typeof useSegments>);
    mockRouterPush.mockClear();
    mockBookmarks = [];
    mockHighlights = new Map();
    mockExecutor = undefined;
    mockSvgPack = { availableVersion: null, reader: null, status: 'absent' };
    mockContainerProps = undefined;
  });

  describe('Madinah pages (ADR 0090 decision 4)', () => {
    beforeEach(() => {
      mockMushafProps = undefined;
      mockContainerProps = undefined;
      mockSvgPack = { availableVersion: null, reader: null, status: 'absent' };
    });

    it('keeps the Hafs list while the pack is not in the manifest', async () => {
      mockExecutor = (await openReaderTestContent()).executor;
      useReaderSettings.getState().setMode('mushaf');
      await renderUi(reader());
      expect(mockMushafProps).toBeDefined();
      expect(mockContainerProps).toBeUndefined();
    });

    it('shows the Madinah container for the shown riwayah once the pack is listed', async () => {
      mockExecutor = (await openReaderTestContent()).executor;
      mockSvgPack = { availableVersion: 1, reader: null, status: 'downloading' };
      useReaderSettings.getState().setMode('mushaf');
      await renderUi(reader());
      expect(mockContainerProps?.mushafKey).toBe('hafs');
      expect(mockMushafProps).toBeUndefined();
    });

    it('the read-now action of the card switches to Reading, and keeps the anchor ayah', async () => {
      mockExecutor = (await openReaderTestContent()).executor;
      mockSvgPack = { availableVersion: 1, reader: null, status: 'downloading' };
      useReaderSettings.getState().setMode('mushaf');
      await renderUi(reader());
      await act(async () => {
        mockContainerProps?.onReadNow?.();
      });
      expect(useReaderSettings.getState().mode).toBe('reading');
      expect(mockContainerProps?.anchorVerseKey).toBe('2:255');
    });

    it('keeps the printed Hafs pages above 1×, with the pack’s page numbers, and passes the zoom on', async () => {
      mockExecutor = (await openReaderTestContent()).executor;
      // The pack's pages would put 2:255 on page 600. Word data is in the pack, so the zoom reaches the container.
      mockSvgPack = { availableVersion: 1, reader: { hasWordBoxes: true, hasWordContours: true, pageForAyah: () => 600 }, status: 'installed' };
      useReaderSettings.getState().setMode('mushaf');
      useReaderSettings.getState().setMushafZoom(1.5);
      const view = await renderUi(reader());

      expect(mockMushafProps).toBeUndefined();
      expect(mockContainerProps?.zoom).toBe(1.5);
      await showControls();
      expect(view.getByTestId('reader-title')).toHaveTextContent(new RegExp(formatNumber(600, 'ar')));
    });

    it('keeps the printed pages at every text size, and the text size does not change the view', async () => {
      mockExecutor = (await openReaderTestContent()).executor;
      mockSvgPack = { availableVersion: 1, reader: null, status: 'downloading' };
      useReaderSettings.getState().setMode('mushaf');
      useReaderSettings.getState().setFontScale(1.6);
      await renderUi(reader());
      expect(mockContainerProps?.mushafKey).toBe('hafs');
      expect(mockMushafProps).toBeUndefined();
    });

    it('keeps another riwayah on its printed pages at every size', async () => {
      mockExecutor = (await openReaderTestContent()).executor;
      mockSvgPack = { availableVersion: 1, reader: null, status: 'downloading' };
      useReaderSettings.getState().setMushaf('warsh');
      useReaderSettings.getState().setMode('mushaf');
      useReaderSettings.getState().setFontScale(1.6);
      await renderUi(reader());
      expect(mockContainerProps?.mushafKey).toBe('warsh');
      expect(mockMushafProps).toBeUndefined();
    });

    it('a pinch on the Hafs pages sets the page zoom in steps where the pack has word data', async () => {
      mockExecutor = (await openReaderTestContent()).executor;
      mockSvgPack = {
        availableVersion: 1,
        reader: { hasWordBoxes: true, hasWordContours: true, pageForAyah: () => 1 },
        status: 'installed',
      };
      useReaderSettings.getState().setMode('mushaf');
      await renderUi(reader());
      expect(mockContainerProps).toBeDefined();

      await pinchMushaf(1.5);
      expect(useReaderSettings.getState().mushafZoom).toBe(1.5);
      expect(mockContainerProps?.zoom).toBe(1.5);
      expect(mockMushafProps).toBeUndefined();
    });

    it('a pinch does nothing on a riwayah without word data, which stays at 100%', async () => {
      mockExecutor = (await openReaderTestContent()).executor;
      mockSvgPack = { availableVersion: 1, reader: null, status: 'downloading' };
      useReaderSettings.getState().setMushaf('warsh');
      useReaderSettings.getState().setMode('mushaf');
      await renderUi(reader());

      await pinchMushaf(1.5);
      expect(useReaderSettings.getState().mushafZoom).toBe(1);
      expect(mockContainerProps?.zoom).toBe(1);
    });

    describe('the place across the switch', () => {
      beforeEach(() => {
        usePlayerStore.getState().reset();
      });

      afterEach(() => {
        usePlayerStore.getState().reset();
      });

      it('opens the new view at the ayah the reader scrolled to, while audio keeps the saved place', async () => {
        const { executor } = await openReaderTestContent();
        mockExecutor = executor;
        mockSvgPack = { availableVersion: 1, reader: null, status: 'downloading' };
        useReaderSettings.getState().setMode('mushaf');
        usePlayerStore.getState().beginLoad({ reciterId: 30, chapterId: 2, positionMs: 0, durationMs: 48_000 });
        usePlayerStore.getState().markPlaying();
        usePlayerStore.setState({ activeVerseId: verseKeyToId(executor, '2:256') ?? null });
        const view = await renderUi(reader('2:256'));
        expect(mockContainerProps?.anchorVerseKey).toBe('2:256');

        // The reader drags away from the recitation, and the scroll ends with 2:260 at the top.
        await act(async () => {
          mockContainerProps?.onUserScrollStart?.();
        });
        await act(async () => {
          mockContainerProps?.onTopAyah?.(pageForVerse(executor, '2:260')!, '2:260');
        });
        expect(storage.getString(storageKeys.readerLastVerseKey)).toBe('2:256');

        // A zoom change keeps the page where the reader scrolled to, as a rotation does.
        await act(async () => {
          useReaderSettings.getState().setMushafZoom(1.25);
        });
        expect(mockContainerProps?.anchorVerseKey).toBe('2:260');
        await act(async () => {
          useReaderSettings.getState().setMushafZoom(1);
        });
        expect(mockContainerProps?.anchorVerseKey).toBe('2:260');
        expect(storage.getString(storageKeys.readerLastVerseKey)).toBe('2:256');

        // Following again returns to the recitation.
        await act(async () => {
          fireEvent.press(view.getByRole('button', { name: 'العودة إلى الآية الحالية' }));
        });
        expect(mockContainerProps?.anchorVerseKey).toBe('2:256');
      });

      it('opens the new view at the scrolled place when nothing plays', async () => {
        const { executor } = await openReaderTestContent();
        mockExecutor = executor;
        mockSvgPack = { availableVersion: 1, reader: null, status: 'downloading' };
        useReaderSettings.getState().setMode('mushaf');
        await renderUi(reader());

        await act(async () => {
          mockContainerProps?.onTopAyah?.(pageForVerse(executor, '2:260')!, '2:260');
        });
        await act(async () => {
          useReaderSettings.getState().setMushafZoom(1.25);
        });
        expect(mockContainerProps?.anchorVerseKey).toBe('2:260');
      });
    });
  });

  it('keeps the anchor ayah when the reading mode changes', async () => {
    const view = await renderUi(reader());
    expect(view.getByTestId('reader-screen').props.accessibilityLabel).toBe('2:255');

    await act(async () => {
      useReaderSettings.getState().setMode('focus');
    });

    expect(storage.getString(storageKeys.readerLastVerseKey)).toBe('2:255');
    expect(storage.getString(storageKeys.readerMode)).toBe('focus');
    expect(view.getByTestId('reader-screen').props.accessibilityLabel).toBe('2:255');
  });

  it('passes the saved highlights to the Mushaf list', async () => {
    const { executor } = await openReaderTestContent();
    mockExecutor = executor;
    mockHighlights = new Map([[1, 'green']]);
    useReaderSettings.getState().setMode('mushaf');

    await renderUi(reader());

    expect(mockMushafProps?.highlightsByVerseId).toBe(mockHighlights);
    mockHighlights = new Map();
  });

  it('draws only the Focus chrome in Focus, with the position of the Focus ayah, and drops the resume pill', async () => {
    mockExecutor = (await openReaderTestContent()).executor;
    useReaderSettings.getState().setMode('mushaf');
    const view = await renderUi(reader());

    await act(async () => {
      useReaderSettings.getState().setMode('focus');
    });

    expect(view.getByTestId('focus-exit')).toBeOnTheScreen();
    expect(view.getByTestId('focus-position')).toHaveTextContent(new RegExp(formatNumber(255, 'ar')));
    expect(view.queryByTestId('reader-back')).toBeNull();
    expect(view.queryByTestId('reader-tools')).toBeNull();
    expect(view.queryByTestId('reader-resume-slot')).toBeNull();
  });

  it('exits Focus back to the mode it was entered from', async () => {
    mockExecutor = (await openReaderTestContent()).executor;
    useReaderSettings.getState().setMode('mushaf');
    const view = await renderUi(reader());

    await act(async () => {
      useReaderSettings.getState().setMode('focus');
    });
    await fireEvent.press(view.getByTestId('focus-exit'));
    await showControls();

    expect(useReaderSettings.getState().mode).toBe('mushaf');
    expect(view.getByTestId('reader-back')).toBeOnTheScreen();
  });

  it.each(['ayah', 'tafsir', 'reader-settings'])('leaves the page and toolbar as they were under the %s sheet', async (sheet) => {
    mockExecutor = (await openReaderTestContent()).executor;
    useReaderSettings.getState().setMode('mushaf');
    const closed = await renderUi(reader());
    const inset = flatStyle(closed.getByTestId('reader-mushaf').props.style).paddingTop;
    await closed.unmount();

    jest.mocked(useSegments).mockReturnValue([sheet] as unknown as ReturnType<typeof useSegments>);
    const open = await renderUi(reader());
    await showControls();

    expect(flatStyle(open.getByTestId('reader-mushaf').props.style).paddingTop).toBe(inset);
    expect(open.getByTestId('reader-back')).toBeOnTheScreen();
    expect(open.getByTestId('reader-tools')).toBeOnTheScreen();
  });

  it('saves and shows the page the Mushaf scrolls to after an ayah was turned in Focus', async () => {
    const { executor } = await openReaderTestContent();
    mockExecutor = executor;
    useReaderSettings.getState().setMode('focus');
    const view = await renderUi(reader());

    await fireEvent.press(view.getByTestId('focus-transport-next'));
    expect(view.getByTestId('reader-screen').props.accessibilityLabel).toBe('2:256');

    await act(async () => {
      useReaderSettings.getState().setMode('mushaf');
    });
    expect(mockMushafProps?.anchorVerseKey).toBe('2:256');

    // A hand scroll that ends on 3:1 is what moves the place (ADR 0073).
    const page = pageForVerse(executor, '3:1')!;
    await act(async () => {
      mockMushafProps?.onTopAyah?.(page, '3:1');
    });

    expect(view.getByTestId('reader-screen').props.accessibilityLabel).toBe('3:1');
    await showControls();
    expect(view.getByTestId('reader-title')).toHaveTextContent(new RegExp(formatNumber(page, 'ar')));

    // Saves are batched to one a second; leaving the reader writes the last one.
    await view.unmount();
    expect(storage.getString(storageKeys.readerLastVerseKey)).toBe('3:1');
    expect(storage.getString(storageKeys.readerLastPage)).toBe(String(page));
  });

  describe('pages read, for the badges and the streak', () => {
    let deferred: jest.SpyInstance;
    const realNow = performance.now;
    let now = Date.now() * 2;
    /** The person stays on the page: a page counts only after `MIN_PAGE_MS` on it. */
    const stay = (ms = MIN_PAGE_MS) => {
      now += ms;
    };

    beforeEach(() => {
      // Monotonic across the tests, like a device: it never goes back.
      now += 60_000;
      performance.now = () => now;
      deferred = jest.spyOn(activityBuffer, 'defer').mockImplementation(() => undefined);
    });

    afterEach(() => {
      deferred.mockRestore();
      performance.now = realNow;
    });

    it.each(['mushaf', 'reading'] as const)('counts the page the reader opened on when the person moves on, in %s', async (mode) => {
      const { executor } = await openReaderTestContent();
      mockExecutor = executor;
      useReaderSettings.getState().setMode(mode);
      await renderUi(reader());
      const moveTo = async (verseKey: string) => {
        await act(async () => {
          if (mode === 'mushaf') {
            mockMushafProps?.onUserScrollStart?.();
            mockMushafProps?.onTopAyah?.(pageForVerse(executor, verseKey)!, verseKey);
          } else {
            mockReadingProps?.onUserScrollStart?.();
            mockReadingProps?.onVisibleVerseKey?.(verseKey);
          }
        });
      };
      expect(deferred).not.toHaveBeenCalled();

      stay();
      await moveTo('3:1');
      expect(deferred).toHaveBeenCalledTimes(1);

      // The same page again is not a page left.
      stay();
      await moveTo('3:1');
      expect(deferred).toHaveBeenCalledTimes(1);
    });

    it.each(['mushaf', 'reading'] as const)('counts nothing when the person scrolls on before 10 seconds, in %s', async (mode) => {
      const { executor } = await openReaderTestContent();
      mockExecutor = executor;
      useReaderSettings.getState().setMode(mode);
      await renderUi(reader());
      for (const verseKey of ['3:1', '4:1', '5:1', '114:1']) {
        stay(MIN_PAGE_MS - 1);
        await act(async () => {
          if (mode === 'mushaf') {
            mockMushafProps?.onUserScrollStart?.();
            mockMushafProps?.onTopAyah?.(pageForVerse(executor, verseKey)!, verseKey);
          } else {
            mockReadingProps?.onUserScrollStart?.();
            mockReadingProps?.onVisibleVerseKey?.(verseKey);
          }
        });
      }
      expect(deferred).not.toHaveBeenCalled();
    });

    it('counts a page in Focus when the person turns from its last ayah to the next page, not at every ayah', async () => {
      const { executor } = await openReaderTestContent();
      mockExecutor = executor;
      useReaderSettings.getState().setMode('focus');
      const view = await renderUi(reader());
      const opened = pageForVerse(executor, '2:255');
      let turnedPage = false;
      for (let turn = 0; turn < 12 && !turnedPage; turn += 1) {
        expect(deferred).not.toHaveBeenCalled();
        stay();
        await fireEvent.press(view.getByTestId('focus-transport-next'));
        turnedPage = pageForVerse(executor, view.getByTestId('reader-screen').props.accessibilityLabel) !== opened;
      }
      expect(turnedPage).toBe(true);
      expect(deferred).toHaveBeenCalledTimes(1);
    });
  });

  it('ticks light in Mushaf only when the top page starts a surah', async () => {
    mockExecutor = (await openReaderTestContent()).executor;
    useReaderSettings.getState().setMode('mushaf');
    await renderUi(reader());
    jest.mocked(Haptics.impactAsync).mockClear();

    // Page 2 sets the baseline, page 3 holds no surah start, page 50 starts Al Imran.
    await act(async () => {
      mockMushafProps?.onVisiblePage?.(2, '2:1');
      mockMushafProps?.onVisiblePage?.(3, '2:6');
    });
    expect(Haptics.impactAsync).not.toHaveBeenCalled();

    await act(async () => {
      mockMushafProps?.onVisiblePage?.(50, '3:1');
    });
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledWith('light');
  });

  it('shows a division-start toast when Mushaf enters a page that begins a juz', async () => {
    const { executor } = await openReaderTestContent();
    mockExecutor = executor;
    const juzStart = getVerseByKey(executor, '2:142');
    const before = getVerseByKey(executor, '2:141');
    if (juzStart === undefined || before === undefined || before.page === juzStart.page) {
      throw new Error('Seed must place 2:141 and 2:142 on different pages for this test.');
    }
    useReaderSettings.getState().setMode('mushaf');
    const view = await renderUi(reader());

    await act(async () => {
      mockMushafProps?.onVisiblePage?.(before.page, '2:141');
    });
    expect(view.queryByTestId('division-start-toast')).toBeNull();

    await act(async () => {
      mockMushafProps?.onVisiblePage?.(juzStart.page, '2:142');
    });
    expect(view.getByTestId('division-start-toast-slot')).toBeOnTheScreen();
    expect(view.getByTestId('division-start-toast')).toBeOnTheScreen();
    expect(view.getByLabelText(`بداية الجزء ${formatNumber(juzStart.juz, 'ar')}`)).toBeOnTheScreen();
  });

  it('shows a division-start toast when Mushaf enters a page with a mid-page rub boundary', async () => {
    const { executor } = await openReaderTestContent();
    mockExecutor = executor;
    const rubEnd = getVerseByKey(executor, '2:25');
    const rubStart = getVerseByKey(executor, '2:26');
    if (
      rubEnd === undefined ||
      rubStart === undefined ||
      rubEnd.page !== rubStart.page ||
      rubEnd.rubElHizb === rubStart.rubElHizb
    ) {
      throw new Error('Seed must place 2:25 and 2:26 on the same page with different rubs.');
    }
    const earlierPage = rubEnd.page > 1 ? rubEnd.page - 1 : rubEnd.page;
    useReaderSettings.getState().setMode('mushaf');
    const view = await renderUi(reader());

    await act(async () => {
      mockMushafProps?.onVisiblePage?.(earlierPage, '2:1');
    });
    expect(view.queryByTestId('division-start-toast')).toBeNull();

    await act(async () => {
      mockMushafProps?.onVisiblePage?.(rubStart.page, rubStart.verseKey);
    });
    expect(view.getByTestId('division-start-toast')).toBeOnTheScreen();
    expect(view.getByLabelText(`بداية الربع ${formatNumber(rubStart.rubElHizb, 'ar')}`)).toBeOnTheScreen();
  });

  it('does not show a division-start pill on the first visible verse report in Reading', async () => {
    const { executor } = await openReaderTestContent();
    mockExecutor = executor;
    const juzStart = getVerseByKey(executor, '2:142');
    if (juzStart === undefined) {
      throw new Error('Missing 2:142 in seed.');
    }
    useReaderSettings.getState().setMode('reading');
    const view = await renderUi(reader());

    await act(async () => {
      mockReadingProps?.onVisibleVerseKey?.('2:142');
    });
    expect(view.queryByTestId('division-start-toast')).toBeNull();
  });

  it('shows a division-start pill in Reading when the top ayah starts a new juz', async () => {
    const { executor } = await openReaderTestContent();
    mockExecutor = executor;
    const juzStart = getVerseByKey(executor, '2:142');
    if (juzStart === undefined) {
      throw new Error('Missing 2:142 in seed.');
    }
    useReaderSettings.getState().setMode('reading');
    const view = await renderUi(reader());

    await act(async () => {
      mockReadingProps?.onVisibleVerseKey?.('2:141');
      mockReadingProps?.onVisibleVerseKey?.('2:142');
    });
    expect(view.getByTestId('division-start-toast')).toBeOnTheScreen();
    expect(view.getByLabelText(`بداية الجزء ${formatNumber(juzStart.juz, 'ar')}`)).toBeOnTheScreen();
  });

  it('gives Reading mode the continue-reading ayah, and a hand scroll clears it', async () => {
    mockExecutor = (await openReaderTestContent()).executor;
    useReaderSettings.getState().setMode('reading');
    await renderUi(
      <SafeAreaProvider initialMetrics={metrics}>
        <ReaderScreen markPlace verseKey="2:255" />
      </SafeAreaProvider>,
    );

    expect(mockReadingProps?.placeVerseKey).toBe('2:255');

    await act(async () => {
      mockReadingProps?.onUserScrollStart?.();
    });

    expect(mockReadingProps?.placeVerseKey).toBeNull();
  });

  it('toggles inline tafsir in reading mode without opening the tafsir sheet', async () => {
    mockExecutor = (await openReaderTestContent()).executor;
    useReaderSettings.getState().setMode('reading');
    await renderUi(reader());

    expect(useReaderSelection.getState().inlineTafsirOpen).toBe(false);
    expect(mockReadingProps?.showInlineTafsir).toBe(false);

    await act(async () => {
      mockReadingProps?.onOpenTafsir?.('2:255');
    });

    expect(useReaderSelection.getState().inlineTafsirOpen).toBe(true);
    expect(useReaderSelection.getState().verseKey).toBe('2:255');
    expect(mockRouterPush).not.toHaveBeenCalledWith('/tafsir/2:255');
  });

  it.each(locales)('puts the Quran on the page surface, as the design does, in %s', async (locale) => {
    const view = await renderUi(reader(), { locale });

    expect(flatStyle(view.getByTestId('reader-screen').props.style)).toMatchObject({
      backgroundColor: themes.light.colors.surfacePage,
      flex: 1,
      paddingTop: 0,
    });
  });

  describe('mini player', () => {
    // The bar's footprint above the safe area: 28 + 68 + 12.
    const footprint = 108;

    function setWindowWidth(width: number) {
      Dimensions.set({
        screen: { fontScale: 1, height: 844, scale: 1, width },
        window: { fontScale: 1, height: 844, scale: 1, width },
      });
    }

    function startPlayback() {
      const store = usePlayerStore.getState();
      store.beginLoad({ reciterId: 30, chapterId: 1, positionMs: 0, durationMs: 48_000 });
      store.markPlaying();
    }

    beforeEach(() => {
      setWindowWidth(390);
      usePlayerStore.getState().reset();
    });

    afterEach(() => {
      setWindowWidth(390);
      usePlayerStore.getState().reset();
    });

    it.each(['reading', 'mushaf'] as const)('shows the bar in %s mode and lifts the list past it', async (mode) => {
      mockExecutor = (await openReaderTestContent()).executor;
      useReaderSettings.getState().setMode(mode);
      startPlayback();

      const view = await renderUi(reader());
      if (mode === 'mushaf') {
        await showControls();
      }

      expect(view.getByTestId('mini-player-reader')).toBeOnTheScreen();
      if (mode === 'mushaf') {
        expect(mockMushafProps?.contentBottomInset).toBe(metrics.insets.bottom);
      } else {
        expect(mockReadingProps?.contentBottomInset).toBe(footprint);
      }
    });

    it('draws no bar in Focus mode, and the lists keep no inset there', async () => {
      mockExecutor = (await openReaderTestContent()).executor;
      useReaderSettings.getState().setMode('focus');
      startPlayback();

      const view = await renderUi(reader());

      expect(view.queryByTestId('mini-player-reader')).toBeNull();
      expect(view.queryByTestId('reader-mini-player-dock')).toBeNull();
    });

    it('draws no bar on an expanded window, where the expanded placement takes over', async () => {
      mockExecutor = (await openReaderTestContent()).executor;
      useReaderSettings.getState().setMode('mushaf');
      setWindowWidth(1000);
      startPlayback();

      const view = await renderUi(reader());

      expect(view.queryByTestId('mini-player-reader')).toBeNull();
      expect(mockMushafProps?.contentBottomInset).toBe(metrics.insets.bottom);
    });

    it('draws no bar while the player is idle, and the list keeps no inset', async () => {
      mockExecutor = (await openReaderTestContent()).executor;
      useReaderSettings.getState().setMode('mushaf');

      const view = await renderUi(reader());

      expect(view.queryByTestId('mini-player-reader')).toBeNull();
      expect(mockMushafProps?.contentBottomInset).toBe(metrics.insets.bottom);
    });
  });

  describe('recitation follow', () => {
    beforeEach(() => {
      usePlayerStore.getState().reset();
    });

    afterEach(() => {
      usePlayerStore.getState().reset();
    });

    // Plays surah 2 with the given ayah recited, in Mushaf mode unless another mode is given.
    async function playingAt(verseKey: string, mode: 'mushaf' | 'reading' = 'mushaf') {
      const { executor } = await openReaderTestContent();
      mockExecutor = executor;
      useReaderSettings.getState().setMode(mode);
      usePlayerStore.getState().beginLoad({ reciterId: 30, chapterId: 2, positionMs: 0, durationMs: 48_000 });
      usePlayerStore.getState().markPlaying();
      usePlayerStore.setState({ activeVerseId: verseKeyToId(executor, verseKey) ?? null });
    }

    it('turns the Mushaf to the recited ayah when that ayah is the one opened', async () => {
      await playingAt('2:256');
      await renderUi(reader('2:256'));
      expect(mockMushafProps?.anchorVerseKey).toBe('2:256');
    });

    it('opens the chosen ayah while another ayah is playing, and the pill returns to the recitation', async () => {
      await playingAt('2:256');
      const view = await renderUi(reader());

      expect(mockMushafProps?.anchorVerseKey).toBe('2:255');
      expect(storage.getString(storageKeys.readerLastVerseKey)).toBe('2:256');
      expect(view.getByTestId('reader-resume')).toBeOnTheScreen();

      await act(async () => {
        fireEvent.press(view.getByRole('button', { name: 'العودة إلى الآية الحالية' }));
      });
      expect(mockMushafProps?.anchorVerseKey).toBe('2:256');
    });

    it('a drag stops the follow and shows the pill; the pill resumes at once', async () => {
      await playingAt('2:256');
      const view = await renderUi(reader('2:256'));

      await act(async () => {
        mockMushafProps?.onUserScrollStart?.();
      });
      expect(mockMushafProps?.anchorVerseKey).toBe('2:256');
      expect(view.getByTestId('reader-resume')).toBeOnTheScreen();

      await act(async () => {
        fireEvent.press(view.getByRole('button', { name: 'العودة إلى الآية الحالية' }));
      });
      expect(mockMushafProps?.anchorVerseKey).toBe('2:256');
    });

    it('a paused player does not move the reader', async () => {
      await playingAt('2:256');
      usePlayerStore.getState().markPaused();
      const view = await renderUi(reader());
      expect(mockMushafProps?.anchorVerseKey).toBe('2:255');
      expect(view.getByTestId('reader-screen').props.accessibilityLabel).toBe('2:255');
    });

    it('the saved place is the recited ayah while following, in Mushaf', async () => {
      await playingAt('2:256');
      const view = await renderUi(reader('2:256'));
      expect(view.getByTestId('reader-screen').props.accessibilityLabel).toBe('2:256');
      expect(storage.getString(storageKeys.readerLastVerseKey)).toBe('2:256');
    });

    it('the saved place is the recited ayah while following, in Reading', async () => {
      await playingAt('2:256', 'reading');
      const view = await renderUi(reader('2:256'));
      expect(mockReadingProps?.anchorVerseKey).toBe('2:256');
      expect(view.getByTestId('reader-screen').props.accessibilityLabel).toBe('2:256');
    });

    it('while playing, scrolling does not overwrite the saved place (Reading)', async () => {
      await playingAt('2:256', 'reading');
      const view = await renderUi(reader('2:256'));
      await act(async () => {
        mockReadingProps?.onUserScrollStart?.();
      });
      await act(async () => {
        mockReadingProps?.onVisibleVerseKey?.('2:250');
      });
      expect(view.getByTestId('reader-screen').props.accessibilityLabel).toBe('2:256');
      expect(storage.getString(storageKeys.readerLastVerseKey)).toBe('2:256');
    });

    it('while playing, scrolling does not overwrite the saved place (Mushaf)', async () => {
      await playingAt('2:256');
      const { executor } = await openReaderTestContent();
      const view = await renderUi(reader('2:256'));
      await act(async () => {
        mockMushafProps?.onUserScrollStart?.();
      });
      await act(async () => {
        mockMushafProps?.onVisiblePage?.(pageForVerse(executor, '2:250')!, '2:250');
      });
      expect(view.getByTestId('reader-screen').props.accessibilityLabel).toBe('2:256');
      expect(storage.getString(storageKeys.readerLastVerseKey)).toBe('2:256');
    });
  });

  describe('ADR 0073 the place moves only with a hand scroll', () => {
    let writeAnchor: jest.SpiedFunction<typeof readingAnchor.writeReadingAnchor>;

    beforeEach(() => {
      jest.useFakeTimers();
      usePlayerStore.getState().reset();
      writeAnchor = jest.spyOn(readingAnchor, 'writeReadingAnchor');
    });

    afterEach(() => {
      jest.useRealTimers();
      usePlayerStore.getState().reset();
      writeAnchor.mockRestore();
    });

    // Plays surah 2 with the given ayah recited, in Mushaf.
    async function playingAt(verseKey: string) {
      const { executor } = await openReaderTestContent();
      mockExecutor = executor;
      useReaderSettings.getState().setMode('mushaf');
      usePlayerStore.getState().beginLoad({ reciterId: 30, chapterId: 2, positionMs: 0, durationMs: 48_000 });
      usePlayerStore.getState().markPlaying();
      usePlayerStore.setState({ activeVerseId: verseKeyToId(executor, verseKey) ?? null });
      return executor;
    }

    it('a page report writes no anchor while idle', async () => {
      const { executor } = await openReaderTestContent();
      mockExecutor = executor;
      useReaderSettings.getState().setMode('mushaf');
      await renderUi(reader('2:255'));
      // Flush any write the opening scheduled, so only the page report is counted.
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
      writeAnchor.mockClear();

      await act(async () => {
        mockMushafProps?.onVisiblePage?.(pageForVerse(executor, '2:250')!, '2:250');
      });
      await act(async () => {
        jest.advanceTimersByTime(2000);
      });

      expect(writeAnchor).not.toHaveBeenCalled();
    });

    it('paused on a recited ayah, a page report leaves the saved place on that ayah', async () => {
      const executor = await playingAt('2:256');
      const view = await renderUi(reader('2:256'));
      expect(storage.getString(storageKeys.readerLastVerseKey)).toBe('2:256');

      await act(async () => {
        usePlayerStore.getState().markPaused();
      });
      await act(async () => {
        mockMushafProps?.onVisiblePage?.(pageForVerse(executor, '2:250')!, '2:250');
      });
      await act(async () => {
        jest.advanceTimersByTime(2000);
      });

      expect(storage.getString(storageKeys.readerLastVerseKey)).toBe('2:256');
      expect(view.getByTestId('reader-screen').props.accessibilityLabel).toBe('2:256');
    });

    it('a hand scroll that ends while idle writes the top ayah as the place', async () => {
      const { executor } = await openReaderTestContent();
      mockExecutor = executor;
      useReaderSettings.getState().setMode('mushaf');
      const view = await renderUi(reader('2:255'));
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
      writeAnchor.mockClear();

      const page = pageForVerse(executor, '2:250')!;
      await act(async () => {
        mockMushafProps?.onTopAyah?.(page, '2:250');
      });
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });

      expect(writeAnchor).toHaveBeenCalledWith(expect.objectContaining({ page, verseKey: '2:250' }));
      expect(view.getByTestId('reader-screen').props.accessibilityLabel).toBe('2:250');
    });

    it('a hand scroll that ends while audio plays writes no place of its own', async () => {
      const executor = await playingAt('2:256');
      await renderUi(reader('2:256'));
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
      writeAnchor.mockClear();

      await act(async () => {
        mockMushafProps?.onTopAyah?.(pageForVerse(executor, '2:250')!, '2:250');
      });
      await act(async () => {
        jest.advanceTimersByTime(2000);
      });

      expect(writeAnchor).not.toHaveBeenCalledWith(expect.objectContaining({ verseKey: '2:250' }));
      expect(storage.getString(storageKeys.readerLastVerseKey)).toBe('2:256');
    });
  });

  describe('ADR 0037 follow and tap', () => {
    let writeAnchor: jest.SpiedFunction<typeof readingAnchor.writeReadingAnchor>;

    beforeEach(() => {
      jest.useFakeTimers();
      usePlayerStore.getState().reset();
      writeAnchor = jest.spyOn(readingAnchor, 'writeReadingAnchor').mockImplementation(() => undefined);
    });

    afterEach(() => {
      jest.useRealTimers();
      usePlayerStore.getState().reset();
      writeAnchor.mockRestore();
    });

    async function playingAt(verseKey: string, mode: 'mushaf' | 'reading' | 'focus') {
      const { executor } = await openReaderTestContent();
      mockExecutor = executor;
      useReaderSettings.getState().setMode(mode);
      usePlayerStore.getState().beginLoad({ reciterId: 30, chapterId: 2, positionMs: 0, durationMs: 48_000 });
      usePlayerStore.getState().markPlaying();
      usePlayerStore.setState({ activeVerseId: verseKeyToId(executor, verseKey) ?? null });
      return { executor, verseKey };
    }

    async function scrollAwayFromRecitation(mode: 'mushaf' | 'reading', executor: SqlExecutor) {
      await act(async () => {
        if (mode === 'mushaf') {
          mockMushafProps?.onUserScrollStart?.();
          mockMushafProps?.onVisiblePage?.(pageForVerse(executor, '2:250')!, '2:250');
        } else {
          mockReadingProps?.onUserScrollStart?.();
          mockReadingProps?.onVisibleVerseKey?.('2:250');
        }
      });
    }

    it.each(['mushaf', 'reading'] as const)(
      'in %s, a drag pauses following and it stays paused after 10 s with no jump back',
      async (mode) => {
        const { executor } = await playingAt('2:256', mode);
        await renderUi(reader('2:256'));
        const anchorBefore = mode === 'mushaf' ? mockMushafProps?.anchorVerseKey : mockReadingProps?.anchorVerseKey;

        await scrollAwayFromRecitation(mode, executor);
        await act(async () => {
          jest.advanceTimersByTime(10_000);
        });

        if (mode === 'mushaf') {
          expect(mockMushafProps?.anchorVerseKey).toBe(anchorBefore);
        } else {
          expect(mockReadingProps?.anchorVerseKey).toBe(anchorBefore);
        }
      },
    );

    it.each(['mushaf', 'reading'] as const)(
      'in %s, the resume pill appears off the recited ayah and resumes following',
      async (mode) => {
        const { executor } = await playingAt('2:256', mode);
        const view = await renderUi(reader('2:256'));
        await scrollAwayFromRecitation(mode, executor);

        expect(view.getByTestId('reader-resume')).toBeOnTheScreen();
        await act(async () => {
          fireEvent.press(view.getByRole('button', { name: 'العودة إلى الآية الحالية' }));
        });

        if (mode === 'mushaf') {
          expect(mockMushafProps?.anchorVerseKey).toBe('2:256');
        } else {
          expect(mockReadingProps?.anchorVerseKey).toBe('2:256');
        }
      },
    );

    it.each(['mushaf', 'reading'] as const)(
      'in %s, a play command resumes following but an automatic ayah advance does not',
      async (mode) => {
        const { executor } = await playingAt('2:256', mode);
        await renderUi(reader('2:256'));
        await scrollAwayFromRecitation(mode, executor);

        await act(async () => {
          usePlayerStore.getState().bumpPlayCommand();
        });
        if (mode === 'mushaf') {
          expect(mockMushafProps?.anchorVerseKey).toBe('2:256');
        } else {
          expect(mockReadingProps?.anchorVerseKey).toBe('2:256');
        }

        await scrollAwayFromRecitation(mode, executor);
        const anchorPaused = mode === 'mushaf' ? mockMushafProps?.anchorVerseKey : mockReadingProps?.anchorVerseKey;

        await act(async () => {
          usePlayerStore.setState({ activeVerseId: verseKeyToId(executor, '2:257') ?? null });
        });

        if (mode === 'mushaf') {
          expect(mockMushafProps?.anchorVerseKey).toBe(anchorPaused);
        } else {
          expect(mockReadingProps?.anchorVerseKey).toBe(anchorPaused);
        }
      },
    );

    it.each(['mushaf', 'reading'] as const)(
      'in %s, tapping an ayah opens selection without a highlight write, anchor write or player change',
      async (mode) => {
        mockExecutor = (await openReaderTestContent()).executor;
        useReaderSettings.getState().setMode(mode);
        const playerBefore = usePlayerStore.getState();
        await renderUi(reader('2:255'));

        writeAnchor.mockClear();
        await act(async () => {
          if (mode === 'mushaf') {
            mockMushafProps?.onSelectVerseKey?.('2:250');
          } else {
            mockReadingProps?.onSelectVerseKey?.('2:250');
          }
        });

        expect(useReaderSelection.getState().verseKey).toBe('2:250');
        expect(writeAnchor).not.toHaveBeenCalled();
        expect(usePlayerStore.getState()).toMatchObject({
          chapterId: playerBefore.chapterId,
          status: playerBefore.status,
          activeVerseId: playerBefore.activeVerseId,
        });
        expect(mockMushafProps).not.toHaveProperty('selectedVerseKey');
        expect(mockReadingProps).not.toHaveProperty('selectedVerseKey');
      },
    );

    it('in mushaf, the toolbar ayah actions button opens selection without adding a highlight', async () => {
      mockExecutor = (await openReaderTestContent()).executor;
      useReaderSettings.getState().setMode('mushaf');
      const view = await renderUi(reader('2:255'));
      await showControls();

      await act(async () => {
        fireEvent.press(view.getByRole('button', { name: 'خيارات الآية' }));
      });

      expect(useReaderSelection.getState().verseKey).not.toBeNull();
    });

    it.each(['mushaf', 'reading'] as const)(
      'in %s, no resume pill after tapping an ayah and scrolling away while idle',
      async (mode) => {
        mockExecutor = (await openReaderTestContent()).executor;
        useReaderSettings.getState().setMode(mode);
        const view = await renderUi(reader('2:255'));

        await act(async () => {
          if (mode === 'mushaf') {
            mockMushafProps?.onSelectVerseKey?.('2:250');
            mockMushafProps?.onVisiblePage?.(pageForVerse(mockExecutor!, '2:252')!, '2:252');
          } else {
            mockReadingProps?.onSelectVerseKey?.('2:250');
            mockReadingProps?.onVisibleVerseKey?.('2:252');
          }
        });

        expect(view.queryByTestId('reader-resume')).toBeNull();
      },
    );

    it('in focus, shows the resume pill off the recited ayah and returns on press', async () => {
      await playingAt('2:256', 'focus');
      const view = await renderUi(reader('2:255'));

      expect(view.getByTestId('reader-resume')).toBeOnTheScreen();
      await act(async () => {
        fireEvent.press(view.getByRole('button', { name: 'العودة إلى الآية الحالية' }));
      });
      expect(view.getByTestId('reader-screen').props.accessibilityLabel).toBe('2:256');
    });

    describe('in focus, the stage goes on with the reciter', () => {
      const stageKey = (view: Awaited<ReturnType<typeof renderUi>>) => view.getByTestId('reader-screen').props.accessibilityLabel;
      const washOf = (view: Awaited<ReturnType<typeof renderUi>>) =>
        flatStyle(view.getByTestId('focus-stage-current').props.style).backgroundColor;
      const recite = async (executor: SqlExecutor, verseKey: string | null) => {
        await act(async () => {
          // The player itself is not running here, so a step leaves it failed: the recitation goes on as on a phone.
          usePlayerStore.setState({ activeVerseId: verseKey === null ? null : (verseKeyToId(executor, verseKey) ?? null), status: 'playing' });
        });
      };

      it('moves to each next ayah and highlights it', async () => {
        const { executor } = await playingAt('2:255', 'focus');
        const view = await renderUi(reader('2:255'));
        for (const key of ['2:256', '2:257']) {
          await recite(executor, key);
          expect(stageKey(view)).toBe(key);
          expect(washOf(view)).toBe(themes.light.colors.highlightActive);
        }
      });

      it('after Next was pressed while reciting, keeps going from the ayah stepped to', async () => {
        const { executor } = await playingAt('2:255', 'focus');
        const view = await renderUi(reader('2:255'));
        await fireEvent.press(view.getByTestId('focus-transport-next'));
        expect(stageKey(view)).toBe('2:256');

        await recite(executor, '2:256');
        await recite(executor, '2:257');
        expect(stageKey(view)).toBe('2:257');
        expect(washOf(view)).toBe(themes.light.colors.highlightActive);
      });

      it('after a nudge of the recited ayah, goes on when the reciter leaves it, also across a surah gap', async () => {
        const { executor } = await playingAt('2:255', 'focus');
        const view = await renderUi(reader('2:255'));
        await act(async () => {
          view.getByTestId('focus-stage-scroll').props.onScrollBeginDrag();
        });
        await recite(executor, null);
        await recite(executor, '2:256');
        expect(stageKey(view)).toBe('2:256');
      });

      it('stays on an ayah turned away from the recitation', async () => {
        const { executor } = await playingAt('2:256', 'focus');
        const view = await renderUi(reader('2:250'));
        await recite(executor, '2:257');
        expect(stageKey(view)).toBe('2:250');
        expect(view.getByTestId('reader-resume')).toBeOnTheScreen();
      });

      it('keeps the recited ayah on the stage when the player pauses', async () => {
        const { executor } = await playingAt('2:255', 'focus');
        const view = await renderUi(reader('2:255'));
        await fireEvent.press(view.getByTestId('focus-transport-next'));
        await recite(executor, '2:256');
        await recite(executor, '2:258');
        await act(async () => {
          usePlayerStore.setState({ status: 'paused' });
        });
        expect(stageKey(view)).toBe('2:258');
      });
    });

    it('in focus, tapping opens selection without writing the anchor', async () => {
      mockExecutor = (await openReaderTestContent()).executor;
      useReaderSettings.getState().setMode('focus');
      const view = await renderUi(reader('1:1'));
      writeAnchor.mockClear();

      await fireEvent.press(view.getByTestId('focus-stage-marker'));

      expect(useReaderSelection.getState().verseKey).toBe('1:1');
      expect(writeAnchor).not.toHaveBeenCalled();
    });
  });

  describe('ADR 0072 a tap only opens options', () => {
    let setHighlight: jest.SpiedFunction<typeof repository.setHighlight>;

    beforeEach(() => {
      setHighlight = jest.spyOn(repository, 'setHighlight').mockImplementation(() => null);
    });

    afterEach(() => {
      setHighlight.mockRestore();
    });

    it.each([
      ['mushaf', 'onSelectVerseKey'],
      ['mushaf', 'onOpenAyahActions'],
      ['reading', 'onSelectVerseKey'],
      ['reading', 'onOpenAyahActions'],
    ] as const)('in %s, %s sets the selection and never writes a highlight', async (mode, handler) => {
      mockExecutor = (await openReaderTestContent()).executor;
      useReaderSettings.getState().setMode(mode);
      await renderUi(reader('2:255'));

      await act(async () => {
        if (mode === 'mushaf') {
          mockMushafProps?.[handler]?.('2:250');
        } else {
          mockReadingProps?.[handler]?.('2:250');
        }
      });

      expect(useReaderSelection.getState().verseKey).toBe('2:250');
      expect(setHighlight).not.toHaveBeenCalled();
    });

    it('in focus, pressing the ayah marker sets the selection and never writes a highlight', async () => {
      mockExecutor = (await openReaderTestContent()).executor;
      useReaderSettings.getState().setMode('focus');
      const view = await renderUi(reader('1:1'));

      await fireEvent.press(view.getByTestId('focus-stage-marker'));

      expect(useReaderSelection.getState().verseKey).toBe('1:1');
      expect(setHighlight).not.toHaveBeenCalled();
    });
  });

  describe('ADR 0070 saved wash and place wash', () => {
    it('in mushaf, a verse bookmark is washed green in the highlights the list draws', async () => {
      const { executor } = await openReaderTestContent();
      mockExecutor = executor;
      useReaderSettings.getState().setMode('mushaf');
      const savedId = verseKeyToId(executor, '2:250')!;
      mockBookmarks = [{ id: 'bookmark-1', verseId: savedId, kind: 'verse', page: null, clientUpdatedAt: 1 }];

      await renderUi(reader('2:255'));

      expect(mockMushafProps?.highlightsByVerseId?.get(savedId)).toBe('green');
    });

    it("in mushaf, a saved ayah with its own colour keeps that colour (ADR 0073, decision 5)", async () => {
      const { executor } = await openReaderTestContent();
      mockExecutor = executor;
      useReaderSettings.getState().setMode('mushaf');
      const savedId = verseKeyToId(executor, '2:250')!;
      mockBookmarks = [{ id: 'bookmark-1', verseId: savedId, kind: 'verse', page: null, clientUpdatedAt: 1 }];
      mockHighlights = new Map([[savedId, 'rose']]);

      await renderUi(reader('2:255'));

      expect(mockMushafProps?.highlightsByVerseId?.get(savedId)).toBe('rose');
    });

    it('in mushaf, a page bookmark adds no wash', async () => {
      const { executor } = await openReaderTestContent();
      mockExecutor = executor;
      useReaderSettings.getState().setMode('mushaf');
      const verseId = verseKeyToId(executor, '2:250')!;
      mockBookmarks = [{ id: 'bookmark-1', verseId, kind: 'page', page: 50, clientUpdatedAt: 1 }];

      await renderUi(reader('2:255'));

      expect(mockMushafProps?.highlightsByVerseId?.has(verseId)).toBe(false);
    });

    it('in mushaf, a continue-reading open washes the opened ayah as the place', async () => {
      mockExecutor = (await openReaderTestContent()).executor;
      useReaderSettings.getState().setMode('mushaf');

      await renderUi(
        <SafeAreaProvider initialMetrics={metrics}>
          <ReaderScreen markPlace verseKey="2:255" />
        </SafeAreaProvider>,
      );

      expect(mockMushafProps?.placeVerseKey).toBe('2:255');
    });

    it('in mushaf, the place wash ends at the first drag', async () => {
      mockExecutor = (await openReaderTestContent()).executor;
      useReaderSettings.getState().setMode('mushaf');
      await renderUi(
        <SafeAreaProvider initialMetrics={metrics}>
          <ReaderScreen markPlace verseKey="2:255" />
        </SafeAreaProvider>,
      );

      await act(async () => {
        mockMushafProps?.onUserScrollStart?.();
      });

      expect(mockMushafProps?.placeVerseKey).toBeNull();
    });

    it('in mushaf, the place wash ends at a mode change', async () => {
      mockExecutor = (await openReaderTestContent()).executor;
      useReaderSettings.getState().setMode('mushaf');
      await renderUi(
        <SafeAreaProvider initialMetrics={metrics}>
          <ReaderScreen markPlace verseKey="2:255" />
        </SafeAreaProvider>,
      );

      await act(async () => {
        useReaderSettings.getState().setMode('reading');
      });
      await act(async () => {
        useReaderSettings.getState().setMode('mushaf');
      });

      expect(mockMushafProps?.placeVerseKey).toBeNull();
    });

    it.each(['mushaf', 'reading'] as const)('in %s, a brief place wash ends by itself', async (mode) => {
      mockExecutor = (await openReaderTestContent()).executor;
      useReaderSettings.getState().setMode(mode);
      const place = () => (mode === 'mushaf' ? mockMushafProps : mockReadingProps)?.placeVerseKey;
      jest.useFakeTimers();
      try {
        await renderUi(
          <SafeAreaProvider initialMetrics={metrics}>
            <ReaderScreen markPlace="brief" verseKey="2:255" />
          </SafeAreaProvider>,
        );
        expect(place()).toBe('2:255');

        await act(async () => {
          jest.advanceTimersByTime(BRIEF_PLACE_MS);
        });
        expect(place()).toBeNull();
      } finally {
        jest.useRealTimers();
      }
    });

    it('without markPlace, the Mushaf list gets no place wash', async () => {
      mockExecutor = (await openReaderTestContent()).executor;
      useReaderSettings.getState().setMode('mushaf');

      await renderUi(reader('2:255'));

      expect(mockMushafProps?.placeVerseKey ?? null).toBeNull();
    });
  });

  describe('ADR 0104 Mushaf immersive controls', () => {
    beforeEach(() => {
      Dimensions.set({
        screen: { fontScale: 1, height: 844, scale: 1, width: 390 },
        window: { fontScale: 1, height: 844, scale: 1, width: 390 },
      });
      usePlayerStore.getState().reset();
    });

    afterEach(() => {
      usePlayerStore.getState().reset();
    });

    async function playingMushaf() {
      mockExecutor = (await openReaderTestContent()).executor;
      useReaderSettings.getState().setMode('mushaf');
      const store = usePlayerStore.getState();
      store.beginLoad({ reciterId: 30, chapterId: 2, positionMs: 0, durationMs: 48_000 });
      store.markPlaying();
    }

    it('opens with the toolbar and the player bar hidden, and the audio keeps playing', async () => {
      await playingMushaf();
      const statusBefore = usePlayerStore.getState().status;
      const view = await renderUi(reader('2:255'));

      expect(view.queryByTestId('reader-toolbar')).toBeNull();
      expect(view.queryByTestId('mini-player-reader')).toBeNull();
      expect(usePlayerStore.getState().status).toBe(statusBefore);
    });

    it('a tap shows the toolbar and the player bar, and a second tap hides them', async () => {
      await playingMushaf();
      const view = await renderUi(reader('2:255'));

      await showControls();
      expect(view.getByTestId('reader-toolbar')).toBeOnTheScreen();
      expect(view.getByTestId('mini-player-reader')).toBeOnTheScreen();

      await showControls();
      expect(view.queryByTestId('reader-toolbar')).toBeNull();
      expect(view.queryByTestId('mini-player-reader')).toBeNull();
      // They slide out rather than vanish: still mounted while the hide runs, but untouchable and hidden from VoiceOver.
      for (const id of ['reader-toolbar-slide', 'reader-mini-player-slide']) {
        const slide = view.getByTestId(id, { includeHiddenElements: true });
        expect(slide.props.pointerEvents).toBe('none');
        expect(slide.props.accessibilityElementsHidden).toBe(true);
      }
    });

    it('a hand scroll hides the shown controls', async () => {
      await playingMushaf();
      const view = await renderUi(reader('2:255'));
      await showControls();

      await act(async () => {
        mockMushafProps?.onUserScrollStart?.();
      });

      expect(view.queryByTestId('reader-toolbar')).toBeNull();
    });

    it('the page keeps the same insets whether the controls show or not', async () => {
      await playingMushaf();
      await renderUi(reader('2:255'));
      expect(mockMushafProps?.topInset).toBe(metrics.insets.top);
      expect(mockMushafProps?.contentBottomInset).toBe(metrics.insets.bottom);

      await showControls();

      expect(mockMushafProps?.topInset).toBe(metrics.insets.top);
      expect(mockMushafProps?.contentBottomInset).toBe(metrics.insets.bottom);
    });

    it('the page does not move when the bars hide and the live insets drop with them', async () => {
      await playingMushaf();
      const shown = { bottom: 20, left: 0, right: 0, top: 24 };
      const hidden = { bottom: 0, left: 0, right: 0, top: 0 };
      const at = (insets: typeof shown) => (
        <SafeAreaProvider initialMetrics={metrics}>
          <SafeAreaInsetsContext.Provider value={insets}>
            <ReaderScreen verseKey="2:255" />
          </SafeAreaInsetsContext.Provider>
        </SafeAreaProvider>
      );
      const view = await renderUi(at(shown));
      // renderUi wraps the theme; a rerender keeps the same tree so the screen keeps its state.
      const insetsBecome = (insets: typeof shown) => act(() => view.rerender(<ThemeProvider name="light">{at(insets)}</ThemeProvider>));
      const slotHeight = () => flatStyle(view.getByTestId('reader-mini-player-slot').props.style).height;
      const expectStill = () => {
        expect(mockMushafProps?.topInset).toBe(shown.top);
        expect(mockMushafProps?.contentBottomInset).toBe(shown.bottom);
        expect(slotHeight()).toBe(shown.bottom);
      };
      expectStill();

      // The hidden status bar and navigation bar take their insets away at the same window size.
      await insetsBecome(hidden);
      expectStill();

      await showControls();
      await insetsBecome(shown);
      expectStill();

      await showControls();
      await insetsBecome(hidden);
      expectStill();
    });

    it('starts hidden again after a trip to Reading', async () => {
      await playingMushaf();
      const view = await renderUi(reader('2:255'));
      await showControls();

      await act(async () => {
        useReaderSettings.getState().setMode('reading');
      });
      await act(async () => {
        useReaderSettings.getState().setMode('mushaf');
      });

      expect(view.queryByTestId('reader-toolbar')).toBeNull();
      expect(view.queryByTestId('mini-player-reader')).toBeNull();
    });
  });

  describe('opened from a khatma (ADR 0130 item 7)', () => {
    const plan = (id: string, startDate: string): KhatmaPlan => ({
      clientUpdatedAt: 1,
      completedAt: null,
      durationDays: 30,
      endVerseId: 6236,
      id,
      name: id,
      startDate,
      startVerseId: 1,
      status: 'active',
      type: 'tilawah',
    });

    beforeEach(() => {
      mockActivePlans = [plan('older', '2000-01-01'), plan('newer', '2000-02-01')];
      mockMarkerPlanIds.length = 0;
      useKhatmaOrigin.getState().setPlanId(null);
    });

    afterEach(() => {
      mockActivePlans = [];
    });

    it('sets the origin from the route and clears it when the reader closes', async () => {
      const view = await renderUi(reader('2:255', 'newer'));
      expect(useKhatmaOrigin.getState().planId).toBe('newer');

      await act(async () => {
        view.unmount();
      });
      expect(useKhatmaOrigin.getState().planId).toBeNull();
    });

    it('clears the origin when the reader opens without the khatma param', async () => {
      useKhatmaOrigin.getState().setPlanId('newer');
      await renderUi(reader());

      expect(useKhatmaOrigin.getState().planId).toBeNull();
    });

    it('draws the marker of the khatma it was opened from', async () => {
      await renderUi(reader('2:255', 'newer'));

      expect(mockMarkerPlanIds.at(-1)).toBe('newer');
    });

    it('otherwise draws the marker of the oldest started khatma', async () => {
      await renderUi(reader());

      expect(mockMarkerPlanIds.at(-1)).toBe('older');
    });
  });

  it('uses theme tokens only', () => {
    expect(featureComponentLiterals('features/reader/screens/ReaderScreen.tsx')).toEqual([]);
  });
});
