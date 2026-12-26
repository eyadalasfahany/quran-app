import { router } from 'expo-router';
import { act, fireEvent, within } from '@testing-library/react-native';
import { Dimensions, I18nManager, Platform } from 'react-native';

import { tabContentClearance } from '@/core/layout/tab-bar-clearance';
import { MINI_PLAYER_TABS_FOOTPRINT } from '@/features/audio/mini-player-metrics';

import { openContentDb } from '@/core/db/content/open';
import { toLocalDateString } from '@/features/khatma/data';
import { resolvePlanBounds } from '@/features/khatma/plan-bounds';
import { listReciters, type CatalogReciter } from '@/features/audio/data/reciters';
import { useRecentListens } from '@/features/audio/data/recent-listens-hooks';
import type { RecentListen } from '@/features/audio/data/recent-listens';
import { pause } from '@/features/audio/player';
import { usePlayerStore } from '@/features/audio/playerStore';
import { playRecentListen } from '@/features/audio/reciter-playback';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { themes } from '@/core/theme';
import { getChapter, type ChapterRecord } from '@/features/reader/data/chapters';
import { getVerseByKey, type VerseRecord } from '@/features/reader/data/verses';
import { seerahHref } from '@/features/seerah/routes';

import { renderUi } from '../../../../jest/render-ui';

import { HomeScreen } from './HomeScreen';

import { markWird, resolveTodayWird } from '@/features/khatma/mark-today';

// The wird record and its lookup read the content database; these tests set what they return.
jest.mock('@/features/khatma/mark-today', () => ({
  ...jest.requireActual<typeof import('@/features/khatma/mark-today')>('@/features/khatma/mark-today'),
  markWird: jest.fn(),
  resolveTodayWird: jest.fn(() => null),
  wirdPlaces: jest.fn(() => ({ from: 'آية 1', to: 'آية 7' })),
}));

const mockInsets = { bottom: 0, left: 0, right: 0, top: 0 };
jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return {
    ...actual,
    useSafeAreaInsets: () => mockInsets,
  };
});

jest.mock('expo-router', () => ({
  router: { navigate: jest.fn(), push: jest.fn() },
  useFocusEffect: jest.fn(),
}));

// An empty in-memory user database, for the «محاسبة اليوم» row.
jest.mock('@/core/db/user/open', () => {
  let executor: unknown;
  return {
    ...jest.requireActual<typeof import('@/core/db/user/open')>('@/core/db/user/open'),
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    openUserDb: () => ({ executor: (executor ??= require('../../../../jest/azkar-test-db').openAzkarUserDb().executor) }),
  };
});

// No active Khatma plan by default; the wird tests set the plans.
const mockPlan: { plans: unknown[] } = { plans: [] };
jest.mock('@/features/khatma/data', () => ({
  ...jest.requireActual<typeof import('@/features/khatma/data')>('@/features/khatma/data'),
  useActivePlanLogs: () => ({ data: [] }),
  useActivePlans: () => ({ data: mockPlan.plans }),
  usePlanLogs: () => ({ data: [] }),
}));

jest.mock('@/features/khatma/plan-bounds', () => ({
  resolvePlanBounds: jest.fn(() => null),
}));

// Flipped to false to show the content database still opening.
const mockContentDb: { ready: boolean } = { ready: true };
jest.mock('@/core/db/content/open', () => ({
  openContentDb: jest.fn(() => {
    throw new Error('openContentDb is unavailable under Jest.');
  }),
  useContentDb: () => ({ error: null, ready: mockContentDb.ready }),
}));

jest.mock('@/core/sync/useStaleContent', () => ({
  useStaleContent: jest.fn(() => false),
}));

jest.mock('@/features/reader/data/verses', () => ({
  getVerseByKey: jest.fn(),
}));

jest.mock('@/features/audio/data/recent-listens-hooks', () => ({
  useRecentListens: jest.fn(() => ({ data: [] })),
}));

jest.mock('@/features/audio/data/reciters', () => ({
  listReciters: jest.fn(() => []),
}));

jest.mock('@/features/audio/player', () => ({
  ...jest.requireActual<typeof import('@/features/audio/player')>('@/features/audio/player'),
  pause: jest.fn(),
}));

jest.mock('@/features/audio/reciter-playback', () => ({
  playRecentListen: jest.fn(() => Promise.resolve()),
}));

// Azkar content availability (ADR 0017): off by default, so every Azkar block is hidden unless a test turns it on.
const mockAzkar: { available: boolean; continueAzkar: unknown; recent: unknown[]; sessions: unknown[] } = {
  available: false,
  continueAzkar: null,
  recent: [],
  sessions: [],
};
jest.mock('@/features/azkar/data', () => ({
  useAzkarAvailable: () => mockAzkar.available,
  useContinueAzkar: () => mockAzkar.continueAzkar,
  useRecentAzkarItems: () => mockAzkar.recent,
  useSessionCategoryProgress: () => mockAzkar.sessions,
}));

const mockDuas = { available: true };
const mockSeerah = { card: false };
jest.mock('@/features/seerah/availability', () => ({ useSeerahMenuCard: () => mockSeerah.card }));
const mockHadith = { tile: false, menuCard: false };
jest.mock('@/features/hadith/availability', () => ({
  useHadithHomeEntry: () => mockHadith,
}));
jest.mock('@/features/duas/data/hooks', () => ({
  useDuasAvailable: () => mockDuas.available,
  useMyDuas: () => [],
}));

// No prayer location by default, so the next-prayer card asks for one. Only the location is mocked; the rest is real.
const mockLocation: { coords: { lat: number; lng: number } | null } = { coords: null };
jest.mock('@/features/salah/hooks', () => ({
  ...jest.requireActual<typeof import('@/features/salah/hooks')>('@/features/salah/hooks'),
  usePrayerLocation: () => ({ coords: mockLocation.coords, permissionStatus: 'granted', refresh: jest.fn(), source: 'auto' }),
}));

jest.mock('@/features/reader/data/chapters', () => ({
  ...jest.requireActual('@/features/reader/data/chapters'),
  getChapter: jest.fn(),
}));

const chapter: ChapterRecord = {
  bismillahImlaei: null,
  bismillahPre: 1,
  bismillahText: null,
  id: 2,
  nameArabic: 'البقرة',
  nameEn: 'The Cow',
  nameSimple: 'Al-Baqarah',
  pageEnd: 49,
  pageStart: 2,
  revelationOrder: 87,
  revelationPlace: 'madinah',
  versesCount: 286,
};

const verse: VerseRecord = {
  chapterId: 2,
  hizb: 1,
  id: 262,
  juz: 3,
  page: 42,
  rubElHizb: 1,
  sajdah: 'none',
  textImlaei: null,
  textIndopak: null,
  textSearch: '',
  textUthmani: 'ٱللَّهُ',
  textUthmaniTajweed: null,
  verseKey: '2:255',
  verseNumber: 255,
};

function setWindowWidth(width: number) {
  Dimensions.set({
    screen: { fontScale: 1, height: 844, scale: 1, width },
    window: { fontScale: 1, height: 844, scale: 1, width },
  });
}

describe('HomeScreen', () => {
  beforeEach(() => {
    mockHadith.tile = false;
    mockHadith.menuCard = false;
    setWindowWidth(390);
    storage.remove(storageKeys.readerLastVerseKey);
    jest.mocked(router.push).mockClear();
    jest.mocked(router.navigate).mockClear();
    jest.mocked(openContentDb).mockImplementation(() => {
      throw new Error('openContentDb is unavailable under Jest.');
    });
    jest.mocked(getVerseByKey).mockReset();
    jest.mocked(getChapter).mockReset();
  });

  it('renders the greeting title and the search button without a continue row when the content database is closed', async () => {
    const view = await renderUi(<HomeScreen />);

    expect(view.getByTestId('screen-home')).toBeOnTheScreen();
    expect(view.getByRole('header', { name: 'السلام عليكم' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'بحث' })).toBeOnTheScreen();
    expect(view.queryByTestId('home-continue-reading')).toBeNull();
  });

  it('shows the continue skeleton and the recent listens heading with two row skeletons while the content database opens', async () => {
    mockContentDb.ready = false;
    try {
      const view = await renderUi(<HomeScreen />);

      const card = view.getByTestId('home-continue-loading');
      expect(card.props.accessibilityLabel).toBe('جارٍ التحميل');
      expect(card.props.accessibilityState).toEqual({ busy: true });
      expect(view.queryByTestId('home-continue-reading')).toBeNull();
      expect(view.getByRole('header', { name: 'آخر ما استمعت إليه' })).toBeOnTheScreen();
      expect(view.getByTestId('home-recent-listens-loading').props.accessibilityState).toEqual({ busy: true });
    } finally {
      mockContentDb.ready = true;
    }
  });

  it('runs the sky under a landscape notch and keeps only the content clear of it', async () => {
    mockInsets.left = 44;
    try {
      const view = await renderUi(<HomeScreen />, { locale: 'en' });

      expect(view.getByTestId('screen-home')).toHaveStyle({ paddingEnd: 0, paddingStart: 0 });
      const side = I18nManager.isRTL ? 'paddingEnd' : 'paddingStart';
      expect(view.getByTestId('home-hero')).toHaveStyle({ [side]: themes.light.size.gutterHome + 44 });
      expect(view.getByTestId('home-body-sheet')).toHaveStyle({ [side]: 44 });
    } finally {
      mockInsets.left = 0;
    }
  });

  it('keeps the header search button on compact windows', async () => {
    const view = await renderUi(<HomeScreen />);

    expect(view.getByTestId('home-search')).toBeOnTheScreen();
  });

  it('keeps the header search button on expanded windows, where the tab bar is the same as on a phone (ADR 0051)', async () => {
    setWindowWidth(900);
    const view = await renderUi(<HomeScreen />);

    expect(view.getByTestId('home-search')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'بحث' })).toBeOnTheScreen();
    expect(view.getByRole('header', { name: 'السلام عليكم' })).toBeOnTheScreen();
  });

  it('has no «اكتشف طيبة» card: it is only in the menu (developer, 26 Dec 2026)', async () => {
    const view = await renderUi(<HomeScreen />);

    expect(view.queryByText('اكتشف طيبة')).toBeNull();
  });

  it('opens the search screen from the header button', async () => {
    const view = await renderUi(<HomeScreen />);
    await fireEvent.press(view.getByRole('button', { name: 'بحث' }));

    expect(router.push).toHaveBeenCalledWith('/search');
  });

  it('opens the saved ayah from the continue row', async () => {
    storage.set(storageKeys.readerLastVerseKey, '2:255');
    jest.mocked(openContentDb).mockReturnValue({ executor: {} } as ReturnType<typeof openContentDb>);
    jest.mocked(getVerseByKey).mockReturnValue(verse);
    jest.mocked(getChapter).mockReturnValue(chapter);

    const view = await renderUi(<HomeScreen />);
    await fireEvent.press(view.getByTestId('home-continue-reading'));

    expect(router.push).toHaveBeenCalledWith('/read/2:255?place=1');
  });

  it("names the continue row's surah by its transliteration in English, and in Arabic in Arabic", async () => {
    storage.set(storageKeys.readerLastVerseKey, '2:255');
    jest.mocked(openContentDb).mockReturnValue({ executor: {} } as ReturnType<typeof openContentDb>);
    jest.mocked(getVerseByKey).mockReturnValue(verse);
    jest.mocked(getChapter).mockReturnValue(chapter);

    // The card's text is hidden from screen readers (its label names it), so the title is read by its own test id.
    const shown = { includeHiddenElements: true } as const;
    const english = await renderUi(<HomeScreen />, { locale: 'en' });
    expect(english.getByTestId('home-continue-reading-title', shown)).toHaveTextContent(/Al-Baqarah/);
    expect(english.getByTestId('home-continue-reading-title', shown)).not.toHaveTextContent(/البقرة/);

    const arabic = await renderUi(<HomeScreen />, { locale: 'ar' });
    expect(arabic.getByTestId('home-continue-reading-title', shown)).toHaveTextContent(/البقرة/);
    expect(arabic.getByTestId('home-continue-reading-title', shown)).not.toHaveTextContent(/Al-Baqarah/);
  });

  it('renders the Surahs, Duas, Misbaha, Saved and Reciters tiles without Azkar content', async () => {
    mockAzkar.available = false;
    mockDuas.available = true;
    const view = await renderUi(<HomeScreen />);

    expect(view.getByTestId('home-tiles-surahs')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: /^السور/ })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: /^المحفوظات/ })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: /^القرّاء/ })).toBeOnTheScreen();
    expect(view.queryByRole('button', { name: /^الحديث/ })).toBeNull();
    expect(view.queryByRole('button', { name: /^الأذكار/ })).toBeNull();
    expect(view.getByRole('button', { name: /^الأدعية/ })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: /^المسبحة/ })).toBeOnTheScreen();
    expect(view.getAllByTestId(/^home-tiles-/).length).toBe(5);
  });

  it('shows the Seerah tile, with the frame\'s subtitle, when the Seerah card is available', async () => {
    mockSeerah.card = true;
    try {
      const view = await renderUi(<HomeScreen />);

      fireEvent.press(view.getByRole('button', { name: 'السيرة، سيرة النبي ﷺ' }));
      expect(router.push).toHaveBeenCalledWith(seerahHref.home);
    } finally {
      mockSeerah.card = false;
    }
  });

  it('has «العب مع الآخرين», and opens creating and joining a room', async () => {
    const view = await renderUi(<HomeScreen />);

    await fireEvent.press(view.getByRole('button', { name: 'أنشئ غرفة' }));
    expect(router.push).toHaveBeenLastCalledWith('/quiz/rooms/create');
    await fireEvent.press(view.getByRole('button', { name: 'ادخل غرفة' }));
    expect(router.push).toHaveBeenLastCalledWith('/quiz/rooms/find');
  });

  it('hides the Duas tile when Duas is unavailable', async () => {
    mockDuas.available = false;
    try {
      const view = await renderUi(<HomeScreen />);

      expect(view.queryByTestId('home-tiles-duas')).toBeNull();
      expect(view.queryByRole('button', { name: /^الأدعية/ })).toBeNull();
      expect(view.getAllByTestId(/^home-tiles-/).length).toBe(4);
    } finally {
      mockDuas.available = true;
    }
  });

  it('adds the Azkar, Duas and Misbaha tiles in frame order once Azkar content is installed, and opens them', async () => {
    mockAzkar.available = true;
    mockDuas.available = true;
    try {
      const view = await renderUi(<HomeScreen />);

      expect(view.getAllByTestId(/^home-tiles-/).length).toBe(6);
      expect(view.getAllByTestId(/^home-tiles-/).map((node) => node.props.testID)).toEqual([
        'home-tiles-surahs',
        'home-tiles-azkar',
        'home-tiles-duas',
        'home-tiles-sibha',
        'home-tiles-saved',
        'home-tiles-reciters',
      ]);

      await fireEvent.press(view.getByRole('button', { name: /^الأذكار/ }));
      expect(router.push).toHaveBeenLastCalledWith('/azkar');

      await fireEvent.press(view.getByRole('button', { name: /^الأدعية/ }));
      expect(router.push).toHaveBeenLastCalledWith('/duas');

      await fireEvent.press(view.getByRole('button', { name: /^المسبحة/ }));
      expect(router.push).toHaveBeenLastCalledWith('/sibha');
    } finally {
      mockAzkar.available = false;
    }
  });

  it('navigates to the Mushaf and My Quran tabs and to Listen from the tiles', async () => {
    const view = await renderUi(<HomeScreen />);

    await fireEvent.press(view.getByRole('button', { name: /^السور/ }));
    expect(router.navigate).toHaveBeenLastCalledWith('/(main)/(mushaf)');

    await fireEvent.press(view.getByRole('button', { name: /^المحفوظات/ }));
    expect(router.navigate).toHaveBeenLastCalledWith('/(main)/(my-quran)');

    await fireEvent.press(view.getByRole('button', { name: /^القرّاء/ }));
    expect(router.navigate).toHaveBeenLastCalledWith('/listen');
    expect(router.navigate).toHaveBeenCalledTimes(3);
  });
});

describe('HomeScreen recent listens', () => {
  const reciter: CatalogReciter = {
    installed: true,
    isDefault: false,
    hasTimings: true,
    hasWordSegments: false,
    name: 'Husary',
    nameAr: 'الحصري',
    packSizeBytes: 0,
    resourceId: 31,
    riwayahKey: null,
    audioFileCount: 0,
    style: 'Murattal',
  };
  const listen: RecentListen = { audioFileId: 300, chapterId: 2, lastPositionMs: 4000, playedAt: 2, reciterResourceId: 31 };

  beforeEach(() => {
    setWindowWidth(390);
    jest.mocked(useRecentListens).mockReturnValue({ data: [] } as unknown as ReturnType<typeof useRecentListens>);
    jest.mocked(openContentDb).mockReturnValue({ executor: {} } as ReturnType<typeof openContentDb>);
    jest.mocked(getChapter).mockReturnValue(chapter);
    jest.mocked(listReciters).mockReturnValue([reciter]);
    jest.mocked(playRecentListen).mockClear();
    jest.mocked(pause).mockClear();
    usePlayerStore.getState().reset();
  });

  it('shows pause on a listen that is playing, and pauses from its button', async () => {
    jest.mocked(useRecentListens).mockReturnValue({ data: [listen] } as unknown as ReturnType<typeof useRecentListens>);
    usePlayerStore.setState({ chapterId: 2, reciterId: 31, status: 'playing' });

    const view = await renderUi(<HomeScreen />);
    await fireEvent.press(view.getByRole('button', { name: 'إيقاف مؤقت' }));

    expect(pause).toHaveBeenCalledTimes(1);
    expect(playRecentListen).not.toHaveBeenCalled();
  });

  it('shows the buffering ring and pause on the listen that is starting', async () => {
    jest.mocked(useRecentListens).mockReturnValue({ data: [listen] } as unknown as ReturnType<typeof useRecentListens>);
    usePlayerStore.setState({ startingTarget: { kind: 'listen', resourceId: 31, chapterId: 2 } });

    const view = await renderUi(<HomeScreen />);

    expect(view.getByRole('button', { name: 'إيقاف مؤقت' }).props.accessibilityState).toEqual({ busy: true });
  });

  it('keeps play on a listen when another listen is the one starting', async () => {
    jest.mocked(useRecentListens).mockReturnValue({ data: [listen] } as unknown as ReturnType<typeof useRecentListens>);
    usePlayerStore.setState({ startingTarget: { kind: 'listen', resourceId: 31, chapterId: 3 } });

    const view = await renderUi(<HomeScreen />);

    expect(view.getByRole('button', { name: 'تشغيل سورة البقرة' }).props.accessibilityState).not.toEqual({ busy: true });
  });

  it('keeps play on a listen whose surah is not the one playing', async () => {
    jest.mocked(useRecentListens).mockReturnValue({ data: [listen] } as unknown as ReturnType<typeof useRecentListens>);
    usePlayerStore.setState({ chapterId: 3, reciterId: 31, status: 'playing' });

    const view = await renderUi(<HomeScreen />);

    expect(view.getByRole('button', { name: 'تشغيل سورة البقرة' })).toBeOnTheScreen();
  });

  it('hides the section when there are no recent listens', async () => {
    const view = await renderUi(<HomeScreen />);

    expect(view.queryByTestId('home-recent-listens')).toBeNull();
    expect(view.queryByText('آخر ما استمعت إليه')).toBeNull();
  });

  it('shows the heading and a filled first row with the reciter, surah and style', async () => {
    jest.mocked(useRecentListens).mockReturnValue({ data: [listen] } as unknown as ReturnType<typeof useRecentListens>);

    const view = await renderUi(<HomeScreen />);

    expect(view.getByRole('header', { name: 'آخر ما استمعت إليه' })).toBeOnTheScreen();
    expect(view.getByText('الحصري')).toBeOnTheScreen();
    expect(view.getByText('سورة البقرة · مرتّل')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'تشغيل سورة البقرة' })).toBeOnTheScreen();
  });

  it('resumes the listen with its reciter and saved position when its play button is pressed', async () => {
    jest.mocked(useRecentListens).mockReturnValue({ data: [listen] } as unknown as ReturnType<typeof useRecentListens>);

    const view = await renderUi(<HomeScreen />);
    await fireEvent.press(view.getByRole('button', { name: 'تشغيل سورة البقرة' }));

    expect(playRecentListen).toHaveBeenCalledWith(listen, true);
  });

  it('leaves out a listen whose reciter is not in the catalogue', async () => {
    jest.mocked(useRecentListens).mockReturnValue({ data: [listen] } as unknown as ReturnType<typeof useRecentListens>);
    jest.mocked(listReciters).mockReturnValue([]);

    const view = await renderUi(<HomeScreen />);

    expect(view.queryByTestId('home-recent-listens')).toBeNull();
  });
});

// Home's new sections (ADR 0034): the next prayer, the Azkar blocks, today's progress and the Khatma wird.
function resetHomeMocks() {
  mockAzkar.available = false;
  mockDuas.available = true;
  mockAzkar.continueAzkar = null;
  mockAzkar.recent = [];
  mockAzkar.sessions = [];
  mockLocation.coords = null;
  mockPlan.plans = [];
  storage.remove(storageKeys.dailyGoals);
  storage.remove(storageKeys.azkar.recentScopes);
  storage.remove(storageKeys.sibha.today);
  jest.mocked(router.push).mockClear();
  jest.mocked(openContentDb).mockImplementation(() => {
    throw new Error('openContentDb is unavailable under Jest.');
  });
  jest.mocked(resolvePlanBounds).mockReturnValue(null);
}

const morningSession = { completed: 12, done: false, id: 'morning', title: 'أذكار الصباح', total: 24 };

describe('HomeScreen next prayer', () => {
  beforeEach(() => {
    setWindowWidth(390);
    resetHomeMocks();
  });

  it('asks for a location when none is set, and opens Salah from the card', async () => {
    const view = await renderUi(<HomeScreen />);

    expect(view.getByText('حدّد موقعك لعرض مواقيت الصلاة')).toBeOnTheScreen();
    await fireEvent.press(view.getByRole('button', { name: 'الصلاة القادمة, حدّد موقعك لعرض مواقيت الصلاة' }));

    expect(router.push).toHaveBeenCalledWith('/salah');
  });

  it('shows the next prayer, its time and the time left once a location is set', async () => {
    mockLocation.coords = { lat: 30.0444, lng: 31.2357 };
    const view = await renderUi(<HomeScreen />);

    expect(view.getByTestId('home-hero-next-prayer-name')).toBeOnTheScreen();
    expect(view.getByTestId('home-hero-next-prayer-countdown')).toBeOnTheScreen();
    expect(view.queryByText('حدّد موقعك لعرض مواقيت الصلاة')).toBeNull();
  });
});

describe('HomeScreen Azkar sections', () => {
  beforeEach(() => {
    setWindowWidth(390);
    resetHomeMocks();
  });

  it('hides every Azkar block without Azkar content', async () => {
    const view = await renderUi(<HomeScreen />);

    expect(view.queryByTestId('home-continue-azkar')).toBeNull();
    expect(view.queryByTestId('home-selected-azkar')).toBeNull();
    expect(view.queryByTestId('home-recent-azkar')).toBeNull();
    expect(view.queryByTestId('home-tiles-azkar')).toBeNull();
    // Misbaha has no religious content, so its tile stays.
    expect(view.getByTestId('home-tiles-sibha')).toBeOnTheScreen();
    expect(view.getByTestId('home-daily-progress-empty')).toBeOnTheScreen();
  });

  it('shows the continue card, the selected sessions and the recent list with Azkar content', async () => {
    mockAzkar.available = true;
    mockAzkar.continueAzkar = {
      completed: 2,
      scope: { categoryId: 'morning', entryKey: null, occasion: null, periodKey: 'p', scopeKey: 'category:morning', total: 3 },
    };
    mockAzkar.sessions = [morningSession];
    mockAzkar.recent = [{ href: '/azkar/read/morning', key: 'category:morning', meta: '١٢ من ٢٤', title: 'أذكار الصباح' }];

    const view = await renderUi(<HomeScreen />);

    expect(view.getByTestId('home-continue-azkar')).toBeOnTheScreen();
    expect(view.getByTestId('home-selected-azkar-morning')).toBeOnTheScreen();
    expect(view.getByTestId('home-recent-azkar-category:morning')).toBeOnTheScreen();
  });

  it('resumes the continue card at its scope, and opens a recent scope where the user left off', async () => {
    mockAzkar.available = true;
    mockAzkar.continueAzkar = {
      completed: 2,
      scope: { categoryId: 'morning', entryKey: null, occasion: null, periodKey: 'p', scopeKey: 'category:morning', total: 3 },
    };
    mockAzkar.recent = [{ href: '/azkar/read/morning', key: 'category:morning', meta: '١٢ من ٢٤', title: 'أذكار الصباح' }];

    const view = await renderUi(<HomeScreen />);
    await fireEvent.press(view.getByRole('button', { name: 'تابع الأذكار، أذكار الصباح، ٢ من ٣' }));
    expect(router.push).toHaveBeenLastCalledWith('/azkar/read/morning');

    await fireEvent.press(view.getByRole('button', { name: 'أذكار الصباح، ١٢ من ٢٤' }));
    expect(router.push).toHaveBeenLastCalledWith('/azkar/read/morning');
  });

  it('opens a session from «أذكار مختارة», and every Azkar from «عرض الكل»', async () => {
    mockAzkar.available = true;
    mockAzkar.sessions = [morningSession];

    const view = await renderUi(<HomeScreen />);
    await fireEvent.press(view.getByRole('button', { name: 'أذكار الصباح، ١٢ من ٢٤' }));
    expect(router.push).toHaveBeenLastCalledWith('/azkar/category/morning');

    await fireEvent.press(view.getByRole('button', { name: 'عرض الكل' }));
    expect(router.push).toHaveBeenLastCalledWith('/azkar');
  });

  it('hides the recent list when nothing has been opened', async () => {
    mockAzkar.available = true;

    const view = await renderUi(<HomeScreen />);

    expect(view.queryByTestId('home-recent-azkar')).toBeNull();
  });
});

describe('HomeScreen daily progress', () => {
  beforeEach(() => {
    setWindowWidth(390);
    resetHomeMocks();
  });

  it('prompts for goals with nothing chosen, and opens the goals sheet from its button', async () => {
    const view = await renderUi(<HomeScreen />);

    await fireEvent.press(view.getByRole('button', { name: 'أهدافي اليومية' }));

    expect(router.push).toHaveBeenCalledWith('/daily-goals');
  });

  it('lists the chosen goals with their counts, and edits them from «تعديل»', async () => {
    mockAzkar.available = true;
    mockAzkar.sessions = [morningSession];
    storage.set(storageKeys.dailyGoals, JSON.stringify({ misbahaTarget: 100, sessions: ['morning'], wird: false }));

    const view = await renderUi(<HomeScreen />);

    expect(within(view.getByTestId('home-daily-progress-session:morning')).getByText('١٢ من ٢٤')).toBeOnTheScreen();
    expect(view.getByTestId('home-daily-progress-misbaha')).toBeOnTheScreen();
    expect(view.queryByTestId('home-daily-progress-empty')).toBeNull();

    await fireEvent.press(view.getByRole('button', { name: 'تعديل' }));
    expect(router.push).toHaveBeenLastCalledWith('/daily-goals');
  });

  it('shows the misbaha goal from today’s taps with Azkar content', async () => {
    mockAzkar.available = true;
    storage.set(storageKeys.dailyGoals, JSON.stringify({ misbahaTarget: 100, sessions: [], wird: false }));
    storage.set(storageKeys.sibha.today, JSON.stringify({ date: toLocalDateString(new Date()), total: 50 }));

    const view = await renderUi(<HomeScreen />);

    expect(view.getByLabelText('المسبحة، ٥٠ من ١٠٠')).toBeOnTheScreen();
  });

  it('shows the misbaha goal without Azkar content, and no Azkar sessions', async () => {
    storage.set(storageKeys.dailyGoals, JSON.stringify({ misbahaTarget: 100, sessions: ['morning'], wird: false }));
    storage.set(storageKeys.sibha.today, JSON.stringify({ date: toLocalDateString(new Date()), total: 50 }));

    const view = await renderUi(<HomeScreen />);

    expect(view.getByLabelText('المسبحة، ٥٠ من ١٠٠')).toBeOnTheScreen();
    expect(view.queryByTestId('home-daily-progress-session:morning')).toBeNull();
  });
});

describe('HomeScreen Khatma wird', () => {
  beforeEach(() => {
    setWindowWidth(390);
    resetHomeMocks();
  });

  it('shows the wird card, and no wird row, while the wird is not a tracked goal', async () => {
    mockPlan.plans = [{ durationDays: 30, id: 7, startDate: '2026-10-25', startVerseId: 1 }];
    jest.mocked(openContentDb).mockReturnValue({ executor: {} } as ReturnType<typeof openContentDb>);
    jest.mocked(resolvePlanBounds).mockReturnValue({ pagesTotal: 604 } as unknown as ReturnType<typeof resolvePlanBounds>);
    storage.set(storageKeys.dailyGoals, JSON.stringify({ misbahaTarget: null, sessions: [], wird: false }));

    const view = await renderUi(<HomeScreen />);

    expect(view.getByTestId('home-wird-card')).toBeOnTheScreen();
    expect(view.queryByTestId('home-daily-progress-wird')).toBeNull();
  });

  it('shows the wird as the progress row, and no wird card, once the wird is a tracked goal', async () => {
    mockPlan.plans = [{ durationDays: 30, id: 7, startDate: '2026-10-25', startVerseId: 1 }];
    jest.mocked(openContentDb).mockReturnValue({ executor: {} } as ReturnType<typeof openContentDb>);
    jest.mocked(resolvePlanBounds).mockReturnValue({ pagesTotal: 604 } as unknown as ReturnType<typeof resolvePlanBounds>);
    storage.set(storageKeys.dailyGoals, JSON.stringify({ misbahaTarget: null, sessions: [], wird: true }));

    const view = await renderUi(<HomeScreen />);

    expect(view.queryByTestId('home-wird-card')).toBeNull();
    expect(view.getByTestId('home-daily-progress-wird')).toBeOnTheScreen();
  });

  it('shows the several-khatmas card, and no wird card, once two khatmas are started', async () => {
    mockPlan.plans = [
      { durationDays: 30, id: 7, startDate: '2026-10-25', startVerseId: 1 },
      { durationDays: 30, id: 8, startDate: '2026-10-26', startVerseId: 1 },
    ];
    jest.mocked(openContentDb).mockReturnValue({ executor: {} } as ReturnType<typeof openContentDb>);
    jest.mocked(resolvePlanBounds).mockReturnValue({ pagesTotal: 604 } as unknown as ReturnType<typeof resolvePlanBounds>);
    storage.set(storageKeys.dailyGoals, JSON.stringify({ misbahaTarget: null, sessions: [], wird: false }));

    const view = await renderUi(<HomeScreen />);

    expect(view.getByTestId('home-khatmas-card')).toBeOnTheScreen();
    expect(view.queryByTestId('home-wird-card')).toBeNull();
  });

  it('shows the several-khatmas card as well when the wird is a tracked goal', async () => {
    mockPlan.plans = [
      { durationDays: 30, id: 7, startDate: '2026-10-25', startVerseId: 1 },
      { durationDays: 30, id: 8, startDate: '2026-10-26', startVerseId: 1 },
    ];
    jest.mocked(openContentDb).mockReturnValue({ executor: {} } as ReturnType<typeof openContentDb>);
    jest.mocked(resolvePlanBounds).mockReturnValue({ pagesTotal: 604 } as unknown as ReturnType<typeof resolvePlanBounds>);
    storage.set(storageKeys.dailyGoals, JSON.stringify({ misbahaTarget: null, sessions: [], wird: true }));

    const view = await renderUi(<HomeScreen />);

    expect(view.getByTestId('home-khatmas-card')).toBeOnTheScreen();
    expect(view.getByTestId('home-daily-progress-wird')).toBeOnTheScreen();
  });

  it('hides the wird card and the wird goal without a plan, even when the goal is saved', async () => {
    storage.set(storageKeys.dailyGoals, JSON.stringify({ misbahaTarget: null, sessions: [], wird: true }));

    const view = await renderUi(<HomeScreen />);

    expect(view.queryByTestId('home-wird-card')).toBeNull();
    expect(view.queryByTestId('home-daily-progress-wird')).toBeNull();
    expect(view.getByTestId('home-daily-progress-empty')).toBeOnTheScreen();
  });
});

describe('HomeScreen bottom clearance', () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    setWindowWidth(390);
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'ios' });
  });

  afterEach(async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => originalOs });
    await act(async () => {
      usePlayerStore.getState().reset();
    });
  });

  it('pads the list end by the tab bar footprint plus the page gap while the player is idle', async () => {
    const view = await renderUi(<HomeScreen />);

    expect(view.getByTestId('home-body-sheet').props.style.paddingBottom).toBe(
      tabContentClearance('ios', 0) + 16,
    );
  });

  it('adds the mini player footprint to the list end while something plays', async () => {
    await act(async () => {
      usePlayerStore.setState({ chapterId: 2, reciterId: 31, status: 'playing' });
    });
    const view = await renderUi(<HomeScreen />);

    expect(view.getByTestId('home-body-sheet').props.style.paddingBottom).toBe(
      tabContentClearance('ios', 0) + MINI_PLAYER_TABS_FOOTPRINT + 16,
    );
  });

  describe('Hadith tile', () => {
    it('shows the Hadith tile when a hadith pack is installed', async () => {
      mockHadith.tile = true;
      const view = await renderUi(<HomeScreen />);
      expect(view.getByRole('button', { name: /^الحديث/ })).toBeOnTheScreen();
    });

    it('the Hadith tile opens the collections list', async () => {
      mockHadith.tile = true;
      const view = await renderUi(<HomeScreen />);
      await fireEvent.press(view.getByRole('button', { name: /^الحديث/ }));
      expect(router.push).toHaveBeenLastCalledWith('/hadith');
    });

    it('puts the Hadith tile second, after Surahs', async () => {
      mockHadith.tile = true;
      const view = await renderUi(<HomeScreen />);
      const labels = view.getAllByRole('button').map((button) => button.props.accessibilityLabel as string | undefined);
      const surahs = labels.findIndex((label) => label?.startsWith('السور'));
      expect(surahs).toBeGreaterThanOrEqual(0);
      expect(labels[surahs + 1]?.startsWith('الحديث')).toBe(true);
    });

    it('hides the Hadith tile when no pack is installed', async () => {
      mockHadith.tile = false;
      const view = await renderUi(<HomeScreen />);
      expect(view.queryByRole('button', { name: /^الحديث/ })).toBeNull();
    });

    it('labels the Hadith tile in English as Hadith', async () => {
      mockHadith.tile = true;
      const view = await renderUi(<HomeScreen />, { locale: 'en' });
      expect(view.getByRole('button', { name: /^Hadith/ })).toBeOnTheScreen();
    });
  });
});

describe('HomeScreen marking goals by hand', () => {
  const wird = { ayahCount: 2, completesPlan: false, from: { id: 1 }, to: { id: 7, page: 1 } } as unknown as ReturnType<typeof resolveTodayWird>;

  function openKhatmaWithWird() {
    mockPlan.plans = [{ durationDays: 30, id: 7, startDate: '2026-10-25', startVerseId: 1 }];
    jest.mocked(openContentDb).mockReturnValue({ executor: {} } as ReturnType<typeof openContentDb>);
    jest.mocked(resolvePlanBounds).mockReturnValue({ pagesTotal: 604 } as unknown as ReturnType<typeof resolvePlanBounds>);
    jest.mocked(resolveTodayWird).mockReturnValue(wird);
  }

  beforeEach(() => {
    setWindowWidth(390);
    resetHomeMocks();
    jest.mocked(markWird).mockClear();
    storage.remove(storageKeys.sibha.goalDone);
    jest.mocked(resolveTodayWird).mockReturnValue(null);
  });

  it('marks the misbaha goal at once when its row is pressed', async () => {
    storage.set(storageKeys.dailyGoals, JSON.stringify({ misbahaTarget: 100, sessions: [], wird: false }));
    storage.set(storageKeys.sibha.today, JSON.stringify({ date: toLocalDateString(new Date()), total: 50 }));
    const view = await renderUi(<HomeScreen />);

    await fireEvent.press(view.getByRole('checkbox', { name: 'المسبحة، ٥٠ من ١٠٠' }));

    expect(storage.getString(storageKeys.sibha.goalDone)).toBe(toLocalDateString(new Date()));
    expect(view.queryByRole('checkbox', { name: 'المسبحة، ٥٠ من ١٠٠' })).toBeNull();
  });

  it('asks once before marking every open goal, and cancel writes nothing', async () => {
    openKhatmaWithWird();
    storage.set(storageKeys.dailyGoals, JSON.stringify({ misbahaTarget: 100, sessions: [], wird: true }));
    storage.set(storageKeys.sibha.today, JSON.stringify({ date: toLocalDateString(new Date()), total: 50 }));
    const view = await renderUi(<HomeScreen />);

    await fireEvent.press(view.getByTestId('home-daily-progress-mark-all'));
    const dialog = view.getByTestId('home-mark-goals-dialog');
    expect(within(dialog).getByText('إتمام أهداف اليوم؟')).toBeOnTheScreen();
    expect(within(dialog).getByText(/وستنتقل ختمتك إلى نهاية ورد اليوم/)).toBeOnTheScreen();

    await fireEvent.press(within(dialog).getByRole('button', { name: 'إلغاء' }));
    expect(markWird).not.toHaveBeenCalled();
    expect(storage.getString(storageKeys.sibha.goalDone)).toBeUndefined();
  });

  it('marks every open goal once confirmed, the wird included', async () => {
    openKhatmaWithWird();
    storage.set(storageKeys.dailyGoals, JSON.stringify({ misbahaTarget: 100, sessions: [], wird: true }));
    storage.set(storageKeys.sibha.today, JSON.stringify({ date: toLocalDateString(new Date()), total: 50 }));
    const view = await renderUi(<HomeScreen />);

    await fireEvent.press(view.getByTestId('home-daily-progress-mark-all'));
    const dialog = view.getByTestId('home-mark-goals-dialog');
    await fireEvent.press(within(dialog).getByRole('button', { name: 'أتممتُ أهداف اليوم كلها' }));

    expect(markWird).toHaveBeenCalledWith(expect.anything(), wird);
    expect(storage.getString(storageKeys.sibha.goalDone)).toBe(toLocalDateString(new Date()));
  });

  it('says that the last wird completes the khatma, and warns only once that it cannot be undone', async () => {
    openKhatmaWithWird();
    jest.mocked(resolveTodayWird).mockReturnValue({ ...wird, completesPlan: true } as typeof wird);
    storage.set(storageKeys.dailyGoals, JSON.stringify({ misbahaTarget: 100, sessions: [], wird: true }));
    const view = await renderUi(<HomeScreen />);

    await fireEvent.press(view.getByTestId('home-daily-progress-mark-all'));
    const dialog = view.getByTestId('home-mark-goals-dialog');

    expect(within(dialog).getByText(/هذا آخر ورد في الختمة/)).toBeOnTheScreen();
    expect(within(dialog).queryByText(/وستنتقل ختمتك/)).toBeNull();
  });

  it('asks about the wird alone when its row is pressed, and records it on confirm', async () => {
    openKhatmaWithWird();
    storage.set(storageKeys.dailyGoals, JSON.stringify({ misbahaTarget: null, sessions: [], wird: true }));
    const view = await renderUi(<HomeScreen />);

    await fireEvent.press(view.getByTestId('home-daily-progress-wird'));
    const dialog = view.getByTestId('home-mark-goals-dialog');
    expect(within(dialog).getByText('تسجيل ورد اليوم؟')).toBeOnTheScreen();
    expect(within(dialog).getByText('سيُسجَّل أنك قرأت من آية 1 إلى آية 7، ولا يمكن التراجع عن ذلك.')).toBeOnTheScreen();
    expect(markWird).not.toHaveBeenCalled();

    await fireEvent.press(within(dialog).getByRole('button', { name: 'تسجيل' }));
    expect(markWird).toHaveBeenCalledWith(expect.anything(), wird);
  });
});
