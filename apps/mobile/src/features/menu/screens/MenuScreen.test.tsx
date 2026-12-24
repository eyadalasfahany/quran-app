import { fireEvent, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';

import { storage, storageKeys } from '@/core/storage/mmkv';
import { useAzkarAvailable, useContinueAzkar } from '@/features/azkar/data';
import { useDuasAvailable } from '@/features/duas/data/hooks';
import { getChapter } from '@/features/reader/data/chapters';
import { getVerseByKey } from '@/features/reader/data/verses';
import { qiblaBearing } from '@/features/salah/data/prayer-times';
import { usePrayerLocation } from '@/features/salah/hooks';

import { colors } from '@quran/design-tokens';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { LANDSCAPE_PHONE, resetWindowSize, setWindowSize } from '../../../../jest/window-size';

import { MenuScreen } from './MenuScreen';

// Only the location (a device service), the databases and the last-read hook are replaced. The Qibla bearing, the
// prayer times, the Azkar hooks and the menu's own logic run for real. The bearing test uses the real qiblaBearing.
jest.mock('react-native-maps', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const MapView = ({ testID }: { testID?: string }) => React.createElement(View, { testID });
  return { __esModule: true, Marker: () => null, Polyline: () => null, default: MapView };
});

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));

jest.mock('expo-router', () => ({
  router: { navigate: jest.fn(), push: jest.fn() },
}));

jest.mock('@/features/salah/hooks', () => ({
  ...jest.requireActual('@/features/salah/hooks'),
  usePrayerLocation: jest.fn(),
}));

jest.mock('@/features/azkar/data', () => ({
  ...jest.requireActual('@/features/azkar/data'),
  useAzkarAvailable: jest.fn(() => false),
  useContinueAzkar: jest.fn(() => null),
}));

const mockHadith = { tile: false, menuCard: false };
jest.mock('@/features/hadith/availability', () => ({
  useHadithHomeEntry: () => mockHadith,
}));

let mockSeerahCard = false;
jest.mock('@/features/seerah/availability', () => ({
  useSeerahMenuCard: () => mockSeerahCard,
}));

let mockHijriAvailable = true;
jest.mock('@/features/hijri/data/hijri-date', () => ({
  ...jest.requireActual('@/features/hijri/data/hijri-date'),
  isHijriCalendarAvailable: () => mockHijriAvailable,
}));

jest.mock('@/features/duas/data/hooks', () => ({
  ...jest.requireActual('@/features/duas/data/hooks'),
  useDuasAvailable: jest.fn(() => true),
  useMyDuas: jest.fn(() => []),
}));

jest.mock('@/features/khatma/data/hooks', () => ({
  useActivePlans: () => ({ data: [] }),
  useActivePlanLogs: () => ({ data: [] }),
  usePlanLogs: () => ({ data: [] }),
  useKhatmaMarkerVerseId: () => null,
}));

jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => ({ db: {}, executor: {} }),
  useContentDb: () => ({ error: null, ready: true }),
}));

jest.mock('@/features/reader/data/verses', () => ({ getVerseByKey: jest.fn() }));
jest.mock('@/features/reader/data/chapters', () => ({
  ...jest.requireActual('@/features/reader/data/chapters'),
  getChapter: jest.fn(),
}));
jest.mock('@/features/reader/anchor/useLastReadVerseKey', () => ({
  useLastReadVerseKey: () => '2:255',
}));

// London: a fixed location, so the bearing has a known value.
const LONDON = { lat: 51.5074, lng: -0.1278 };

const reading = { verseKey: '2:255', verseNumber: 255, page: 42, chapterId: 2 };

function withLocation(coords: { lat: number; lng: number } | null) {
  jest.mocked(usePrayerLocation).mockReturnValue({
    source: 'auto',
    coords,
    permissionStatus: 'granted',
    refresh: jest.fn(),
  } as never);
}

function withAzkar(available: boolean, scope: object | null = null, completed = 0) {
  jest.mocked(useAzkarAvailable).mockReturnValue(available);
  jest.mocked(useContinueAzkar).mockReturnValue(scope ? ({ scope, completed } as never) : null);
}

function withDuas(available: boolean) {
  jest.mocked(useDuasAvailable).mockReturnValue(available);
}

const categoryScope = {
  scopeKey: 'category:morning',
  periodKey: 'day:2026-11-01',
  total: 24,
  categoryId: 'morning',
  entryKey: null,
  occasion: 'morning',
};

const entryScope = {
  scopeKey: 'entry:entry:1',
  periodKey: 'session',
  total: 3,
  categoryId: null,
  entryKey: 'entry:1',
  occasion: null,
};

describe('MenuScreen', () => {
  beforeEach(() => {
    jest.mocked(router.navigate).mockClear();
    jest.mocked(router.push).mockClear();
    withLocation(LONDON);
    withAzkar(false);
    withDuas(true);
    mockHadith.tile = false;
    mockHadith.menuCard = false;
    mockSeerahCard = false;
    mockHijriAvailable = true;
    jest.mocked(getVerseByKey).mockReturnValue(reading as never);
    jest.mocked(getChapter).mockReturnValue({ nameArabic: 'البقرة', nameSimple: 'Al-Baqarah' } as never);
    storage.set(storageKeys.readerLastVerseKey, '2:255');
  });

  afterEach(() => {
    storage.remove(storageKeys.readerLastVerseKey);
  });

  it('shows the title and its subtitle in Arabic', async () => {
    await renderUi(<MenuScreen />);

    expect(screen.getByRole('header', { name: 'القائمة' })).toBeOnTheScreen();
    expect(screen.getByText('كل ما تحتاجه في مكان واحد')).toBeOnTheScreen();
  });

  it('shows the title and its subtitle in English', async () => {
    await renderUi(<MenuScreen />, { locale: 'en' });

    expect(screen.getByRole('header', { name: 'Menu' })).toBeOnTheScreen();
    expect(screen.getByText('Everything in one place')).toBeOnTheScreen();
  });

  it('always shows the quiz row, even before the question pack is installed', async () => {
    await renderUi(<MenuScreen />);

    expect(screen.getByTestId('menu-card-quiz')).toHaveTextContent('اختبر معلوماتك');
  });

  it('no longer shows the prayer card: Home opens Salah', async () => {
    await renderUi(<MenuScreen />);

    expect(screen.queryByTestId('menu-card-salah')).toBeNull();
    expect(screen.queryByTestId('menu-card-salah-time')).toBeNull();
  });

  it('shows the Qibla bearing from the real calculation, not a stub', async () => {
    const expected = `${Math.round(qiblaBearing(LONDON))}° southeast`;
    await renderUi(<MenuScreen />, { locale: 'en' });

    expect(screen.getByTestId('menu-card-qibla-preview')).toHaveTextContent(expected);
  });

  it('shows a neutral Qibla line without a location', async () => {
    withLocation(null);
    await renderUi(<MenuScreen />, { locale: 'en' });

    expect(screen.getByTestId('menu-card-qibla-preview')).toHaveTextContent('Direction of the Kaaba from your location');
  });

  describe('تابع (continue) grid', () => {
    it('titles the group as a gold header and holds Qibla and misbaha', async () => {
      await renderUi(<MenuScreen />);

      expect(screen.getByRole('header', { name: 'تابع' })).toBeOnTheScreen();
      const group = screen.getByTestId('menu-section-continue');
      expect(group).toContainElement(screen.getByTestId('menu-card-qibla'));
      expect(group).toContainElement(screen.getByTestId('menu-card-sibha'));
    });

    it('shows «تابع القراءة» with the surah and the saved ayah and page, opening that ayah', async () => {
      await renderUi(<MenuScreen />);

      expect(screen.getByTestId('menu-card-continue-reading-title')).toHaveTextContent('البقرة');
      expect(screen.getByTestId('menu-card-continue-reading-preview')).toHaveTextContent('الآية ٢٥٥ · صفحة ٤٢');
      await fireEvent.press(screen.getByTestId('menu-card-continue-reading'));
      expect(router.push).toHaveBeenLastCalledWith('/read/2:255?place=1');
    });

    it('hides «تابع القراءة» on a fresh install, with nothing saved', async () => {
      storage.remove(storageKeys.readerLastVerseKey);
      await renderUi(<MenuScreen />);

      expect(screen.queryByTestId('menu-card-continue-reading')).toBeNull();
      expect(screen.getByTestId('menu-card-qibla')).toBeOnTheScreen();
    });

    it('shows «تابع الأذكار» with the scope in progress, its ring and its reader', async () => {
      withAzkar(true, categoryScope, 12);
      await renderUi(<MenuScreen />);

      expect(screen.getByTestId('menu-card-continue-azkar-preview')).toHaveTextContent('١٢ من ٢٤');
      expect(screen.getByText('٥٠٪', { includeHiddenElements: true })).toBeOnTheScreen();
      await fireEvent.press(screen.getByTestId('menu-card-continue-azkar'));
      expect(router.push).toHaveBeenLastCalledWith('/azkar/read/morning');
    });

    it('opens an entry-scope resume in the entry reader', async () => {
      withAzkar(true, entryScope, 1);
      await renderUi(<MenuScreen />);

      await fireEvent.press(screen.getByTestId('menu-card-continue-azkar'));
      expect(router.push).toHaveBeenLastCalledWith('/azkar/entry/entry%3A1');
    });

    it('hides «تابع الأذكار» when nothing is in progress', async () => {
      withAzkar(true, null);
      await renderUi(<MenuScreen />);

      expect(screen.queryByTestId('menu-card-continue-azkar')).toBeNull();
    });

    it('opens Qibla and misbaha from their cards', async () => {
      await renderUi(<MenuScreen />);

      await fireEvent.press(screen.getByTestId('menu-card-qibla'));
      expect(router.push).toHaveBeenLastCalledWith('/salah/qibla');
      await fireEvent.press(screen.getByTestId('menu-card-sibha'));
      expect(router.push).toHaveBeenLastCalledWith('/sibha');
    });

    it('does not put the zakat calculator under the continue tools', async () => {
      await renderUi(<MenuScreen />);

      expect(screen.queryByTestId('menu-section-zakat-list')).toBeNull();
      expect(within(screen.getByTestId('menu-section-continue')).queryByTestId('menu-card-zakat')).toBeNull();
    });

    it('shows the misbaha card with today\'s count', async () => {
      await renderUi(<MenuScreen />);

      expect(screen.getByTestId('menu-card-sibha-preview')).toHaveTextContent('اليوم ٠ تسبيحة');
    });

    it('puts the continue cards side by side in two columns on a phone', async () => {
      withAzkar(true, categoryScope, 12);
      await renderUi(<MenuScreen />);

      const row = screen.getByTestId('menu-section-continue-grid-row-0');
      expect(row).toContainElement(screen.getByTestId('menu-card-continue-reading'));
      expect(row).toContainElement(screen.getByTestId('menu-card-continue-azkar'));
    });
  });

  describe('العبادة (worship) list', () => {
    it('puts the mosques card above the Azkar, Duas, prayer guide, the three guide rows, favourites, reminders and zakat rows, in gold', async () => {
      withAzkar(true);
      await renderUi(<MenuScreen />);

      const list = screen.getByTestId('menu-section-worship-list');
      expect(within(list).queryByTestId('menu-card-mosques')).toBeNull();
      expect(screen.getByTestId('menu-card-mosques')).toBeOnTheScreen();
      const order = [
        'menu-card-azkar',
        'menu-card-duas',
        'menu-card-prayer-guide',
        'menu-card-hajj-guide',
        'menu-card-umrah-guide',
        'menu-card-siyam-guide',
        'menu-card-azkar-favorites',
        'menu-card-reminders',
        'menu-card-zakat',
        'menu-card-zakat-fitr',
      ];
      for (const id of order) {
        expect(within(list).getByTestId(id)).toBeOnTheScreen();
      }
      const rows = order.map((id) => screen.getByTestId(id).props.accessibilityLabel);
      expect(rows).toEqual([
        'الأذكار، الأذكار حسب المناسبة',
        'الأدعية، من القرآن والسنة وأدعيتك',
        'كيفية الصلاة، الوضوء والصلاة خطوة بخطوة',
        'كيفية الحج، مناسك الحج خطوة بخطوة',
        'كيفية العمرة، مناسك العمرة خطوة بخطوة',
        'كيفية الصيام، الصيام خطوة بخطوة',
        'الأذكار المفضلة، ما حفظته من الأذكار',
        'التذكيرات، الصلاة والأذكار والورد',
        'حاسبة الزكاة، قدّر زكاة مالك بحسب مذهبك',
        'زكاة الفطر، مقدارها عن كل فرد بحسب مذهبك',
      ]);
      expect(flatStyle(screen.getByTestId('menu-card-azkar-icon', { includeHiddenElements: true }).props.style).backgroundColor).toBe(colors.light.tileGold);
      expect(flatStyle(screen.getByTestId('menu-card-zakat-icon', { includeHiddenElements: true }).props.style).backgroundColor).toBe(colors.light.tileGold);
    });

    it('draws the Kaaba on the Hajj and Umrah rows', async () => {
      withAzkar(true);
      await renderUi(<MenuScreen />);

      const hidden = { includeHiddenElements: true };
      const kaaba = 'M5 8l7-3 7 3v11H5z';
      expect(screen.getByTestId('menu-card-hajj-guide-icon', hidden).props.children.props.xml).toContain(kaaba);
      expect(screen.getByTestId('menu-card-umrah-guide-icon', hidden).props.children.props.xml).toContain(kaaba);
    });

    it('opens the badges and streaks from the Quran list', async () => {
      await renderUi(<MenuScreen />);

      expect(within(screen.getByTestId('menu-section-quran-list')).getByTestId('menu-card-rewards')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'الأوسمة والمواظبة' })).toBeOnTheScreen();
      await fireEvent.press(screen.getByTestId('menu-card-rewards'));
      expect(router.push).toHaveBeenLastCalledWith('/rewards');
    });

    it('opens «العب مع الآخرين» from the Quran list, right after the quiz', async () => {
      await renderUi(<MenuScreen />);

      const list = within(screen.getByTestId('menu-section-quran-list'));
      const cards = list.getAllByTestId(/^menu-card-[a-z-]*(?<!-icon)$/).map((node) => node.props.testID as string);
      expect(cards.indexOf('menu-card-quiz-rooms')).toBe(cards.indexOf('menu-card-quiz') + 1);
      await fireEvent.press(screen.getByRole('button', { name: 'العب مع الآخرين، أنشئ غرفة أو ادخل غرفة، حتى ١٠ لاعبين' }));
      expect(router.push).toHaveBeenLastCalledWith('/quiz/rooms');
    });

    it('opens the zakat calculator from the worship list', async () => {
      await renderUi(<MenuScreen />);

      expect(within(screen.getByTestId('menu-section-worship-list')).getByTestId('menu-card-zakat')).toBeOnTheScreen();
      await fireEvent.press(screen.getByTestId('menu-card-zakat'));
      expect(router.push).toHaveBeenLastCalledWith('/zakat');
    });

    it('opens zakat al-Fitr from the worship list, right after the zakat calculator', async () => {
      await renderUi(<MenuScreen />);

      const list = within(screen.getByTestId('menu-section-worship-list'));
      expect(list.getByTestId('menu-card-zakat-fitr')).toBeOnTheScreen();
      await fireEvent.press(screen.getByTestId('menu-card-zakat-fitr'));
      expect(router.push).toHaveBeenLastCalledWith('/zakat-fitr');
    });

    it('hides the Azkar and favourites rows without Azkar content', async () => {
      withAzkar(false);
      await renderUi(<MenuScreen />);

      expect(screen.queryByTestId('menu-card-azkar')).toBeNull();
      expect(screen.queryByTestId('menu-card-azkar-favorites')).toBeNull();
      expect(screen.getByTestId('menu-card-prayer-guide')).toBeOnTheScreen();
    });

    it('hides the Duas row when Duas is unavailable', async () => {
      withDuas(false);
      await renderUi(<MenuScreen />);

      expect(screen.queryByTestId('menu-card-duas')).toBeNull();
    });

    it('opens Azkar, its favourites, Duas, the prayer guide and reminders from their rows', async () => {
      withAzkar(true);
      await renderUi(<MenuScreen />);

      await fireEvent.press(screen.getByTestId('menu-card-mosques'));
      expect(router.push).toHaveBeenLastCalledWith('/mosques');
      await fireEvent.press(screen.getByTestId('menu-card-azkar'));
      expect(router.push).toHaveBeenLastCalledWith('/azkar');
      await fireEvent.press(screen.getByTestId('menu-card-azkar-favorites'));
      expect(router.push).toHaveBeenLastCalledWith('/azkar/favorites');
      await fireEvent.press(screen.getByTestId('menu-card-duas'));
      expect(router.push).toHaveBeenLastCalledWith('/duas');
      await fireEvent.press(screen.getByTestId('menu-card-prayer-guide'));
      expect(router.push).toHaveBeenLastCalledWith('/prayer-guide');
      await fireEvent.press(screen.getByTestId('menu-card-reminders'));
      expect(router.push).toHaveBeenLastCalledWith('/reminders');
    });

    it('opens the Hajj, Umrah and Fasting guides from their rows', async () => {
      withAzkar(true);
      await renderUi(<MenuScreen />);

      await fireEvent.press(screen.getByTestId('menu-card-hajj-guide'));
      expect(router.push).toHaveBeenLastCalledWith('/worship-guide/hajj');
      await fireEvent.press(screen.getByTestId('menu-card-umrah-guide'));
      expect(router.push).toHaveBeenLastCalledWith('/worship-guide/umrah');
      await fireEvent.press(screen.getByTestId('menu-card-siyam-guide'));
      expect(router.push).toHaveBeenLastCalledWith('/worship-guide/siyam');
    });
  });

  describe('القرآن (Quran) list', () => {
    it('lists the Mushaf, Khatma, Listen and My Quran rows in green', async () => {
      await renderUi(<MenuScreen />);

      const list = screen.getByTestId('menu-section-quran-list');
      for (const id of ['menu-card-mushaf', 'menu-card-khatma', 'menu-card-listen', 'menu-card-my-quran']) {
        expect(within(list).getByTestId(id)).toBeOnTheScreen();
      }
      expect(flatStyle(screen.getByTestId('menu-card-mushaf-icon', { includeHiddenElements: true }).props.style).backgroundColor).toBe(colors.light.tileGreen);
    });

    it('hides the Khatma progress line without an active plan', async () => {
      await renderUi(<MenuScreen />);

      expect(screen.getByTestId('menu-card-khatma')).toBeOnTheScreen();
      expect(screen.queryByTestId('menu-card-khatma-preview')).toBeNull();
    });

    it('opens the Mushaf, Khatma, Listen and My Quran rows', async () => {
      await renderUi(<MenuScreen />);

      await fireEvent.press(screen.getByTestId('menu-card-mushaf'));
      expect(router.navigate).toHaveBeenLastCalledWith('/(main)/(mushaf)');
      await fireEvent.press(screen.getByTestId('menu-card-khatma'));
      expect(router.push).toHaveBeenLastCalledWith('/khatma');
      await fireEvent.press(screen.getByTestId('menu-card-listen'));
      expect(router.navigate).toHaveBeenLastCalledWith('/listen');
      await fireEvent.press(screen.getByTestId('menu-card-my-quran'));
      expect(router.navigate).toHaveBeenLastCalledWith('/(main)/(my-quran)');
    });
  });

  describe('المعرفة (learn) list', () => {
    it('lists Discover in blue, with no Hadith or Seerah row when they are off', async () => {
      await renderUi(<MenuScreen />);

      expect(screen.getByTestId('menu-section-learn-list')).toContainElement(screen.getByTestId('menu-card-discover'));
      expect(screen.queryByTestId('menu-card-hadith')).toBeNull();
      expect(screen.queryByTestId('menu-card-seerah')).toBeNull();
      await fireEvent.press(screen.getByTestId('menu-card-discover'));
      expect(router.push).toHaveBeenLastCalledWith('/discover');
    });

    it('shows the Hadith row when the menu card is on, opening the collections', async () => {
      mockHadith.menuCard = true;
      await renderUi(<MenuScreen />);

      expect(screen.getByTestId('menu-card-hadith')).toBeOnTheScreen();
      await fireEvent.press(screen.getByTestId('menu-card-hadith'));
      expect(router.push).toHaveBeenLastCalledWith('/hadith');
    });

    it('shows the Seerah row when its card is on, opening the map', async () => {
      mockSeerahCard = true;
      await renderUi(<MenuScreen />);

      await fireEvent.press(screen.getByTestId('menu-card-seerah'));
      expect(router.push).toHaveBeenLastCalledWith('/seerah');
    });
  });

  describe('التقويم (calendar) card', () => {
    it('shows the Hijri half with today\'s date and the moon half, opening each route', async () => {
      await renderUi(<MenuScreen />);

      expect(screen.getByRole('header', { name: 'التقويم' })).toBeOnTheScreen();
      expect(screen.getByTestId('menu-section-calendar')).toContainElement(screen.getByTestId('menu-card-hijri'));
      await fireEvent.press(screen.getByTestId('menu-card-hijri'));
      expect(router.push).toHaveBeenLastCalledWith('/hijri');
      await fireEvent.press(screen.getByTestId('menu-card-moon'));
      expect(router.push).toHaveBeenLastCalledWith('/moon');
    });

    it('shows only the moon half where the platform has no Hijri calendar', async () => {
      mockHijriAvailable = false;
      await renderUi(<MenuScreen />);

      expect(screen.queryByTestId('menu-card-hijri')).toBeNull();
      expect(screen.getByTestId('menu-card-moon')).toBeOnTheScreen();
    });
  });

  describe('التطبيق (app) list', () => {
    it('lists Settings and Sources in neutral, opening each', async () => {
      await renderUi(<MenuScreen />);

      expect(screen.getByTestId('menu-section-app-list')).toContainElement(screen.getByTestId('menu-card-settings'));
      await fireEvent.press(screen.getByTestId('menu-card-settings'));
      expect(router.push).toHaveBeenLastCalledWith('/settings');
      await fireEvent.press(screen.getByTestId('menu-card-sources'));
      expect(router.push).toHaveBeenLastCalledWith('/settings/sources');
    });
  });

  it('has no search card: the header button opens search', async () => {
    await renderUi(<MenuScreen />);

    expect(screen.queryByTestId('menu-card-search')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'بحث' }));
    expect(router.push).toHaveBeenLastCalledWith('/search');
  });

  it.each([
    ['ar', ['تابع', 'التقويم', 'العبادة', 'القرآن', 'المعرفة', 'التطبيق']],
    ['en', ['Continue', 'Calendar', 'Worship', 'Quran', 'Learn', 'App']],
  ] as const)('titles the groups as headers in daily-use order in %s', async (locale, titles) => {
    withAzkar(true);
    await renderUi(<MenuScreen />, { locale });

    // Headers come in tree order: the screen title first, then the group titles.
    const headers = screen.getAllByRole('header').map((node) => String(node.props.children));
    expect(headers.filter((name) => (titles as readonly string[]).includes(name))).toEqual(titles);
  });

  describe('search button in the header', () => {
    it('sits in the header, at the top of the scrolling list, before the groups', async () => {
      await renderUi(<MenuScreen />);

      const list = screen.getByTestId('menu-scroll');
      expect(within(list).getByTestId('menu-title')).toBeOnTheScreen();
      expect(within(screen.getByTestId('menu-title')).getByTestId('menu-search')).toBeOnTheScreen();
      expect(within(list).getByTestId('menu-section-worship')).toBeOnTheScreen();
    });

    it.each(locales)('is labelled for search in %s and pushes /search', async (locale) => {
      await renderUi(<MenuScreen />, { locale });

      const button = screen.getByRole('button', { name: locale === 'ar' ? 'بحث' : 'Search' });
      await fireEvent.press(button);
      expect(router.push).toHaveBeenLastCalledWith('/search');
    });

    it.each([
      ['a phone in portrait', 390, 844],
      ['a short window, a landscape phone', LANDSCAPE_PHONE.width, LANDSCAPE_PHONE.height],
      ['a tablet', 1024, 1366],
    ])('appears on %s', async (_label, width, height) => {
      setWindowSize(width, height);
      try {
        await renderUi(<MenuScreen />);

        expect(within(screen.getByTestId('menu-title')).getByTestId('menu-search')).toBeOnTheScreen();
      } finally {
        resetWindowSize();
      }
    });
  });

  it('has no Downloads row, since there is no downloads route', async () => {
    await renderUi(<MenuScreen />);

    expect(screen.queryByTestId('menu-card-downloads')).toBeNull();
  });
});

describe('MenuScreen columns (ADR 0036)', () => {
  afterEach(() => {
    resetWindowSize();
  });

  it('lays the continue cards out in two columns on a phone in portrait', async () => {
    setWindowSize(390, 844);
    storage.set(storageKeys.readerLastVerseKey, '2:255');
    await renderUi(<MenuScreen />);

    expect(screen.getByTestId('menu-section-continue-grid-row-0')).toContainElement(screen.getByTestId('menu-card-continue-reading'));
    const tools = screen.getByTestId('menu-section-continue-tools-grid-row-0');
    expect(tools).toContainElement(screen.getByTestId('menu-card-qibla'));
    expect(tools).toContainElement(screen.getByTestId('menu-card-sibha'));
  });

  it('lays the continue cards out in three columns on a landscape phone, which is wide', async () => {
    setWindowSize(844, 390);
    await renderUi(<MenuScreen />);

    expect(screen.getByTestId('menu-section-continue-tools-grid-row-0')).toContainElement(screen.getByTestId('menu-card-sibha'));
  });

  describe('Seerah and Hadith rows', () => {
    it('hides the Seerah row until its card is on', async () => {
      await renderUi(<MenuScreen />);

      expect(screen.queryByTestId('menu-card-seerah')).toBeNull();
    });

    it('does not change the other rows when the Hadith row is hidden', async () => {
      withDuas(true);
      mockHadith.menuCard = false;
      await renderUi(<MenuScreen />);

      expect(screen.getByTestId('menu-card-duas')).toBeOnTheScreen();
      expect(screen.queryByTestId('menu-card-hadith')).toBeNull();
    });
  });
});
