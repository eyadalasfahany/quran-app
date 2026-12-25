import { fireEvent, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderUi } from '../../../../jest/render-ui';
import { GUIDE_TEXTS } from '../data/texts';
import { PrayerGuideScreen } from './PrayerGuideScreen';
import { reportOncePerDay } from '@/features/rewards/recording/buffer';

// Illustrations come from R2 and the device's files; the screen tests use a ready image.
jest.mock('@/features/rewards/recording/buffer', () => ({
  deferActivity: jest.fn(),
  reportActivity: jest.fn(),
  reportOncePerDay: jest.fn(),
  subscribeActivity: jest.fn(),
}));

jest.mock('../hooks/useGuideImage', () => ({ useGuideImage: () => ({ status: 'ready', uri: 'file:///guide.webp' }) }));
jest.mock('../data/images', () => ({ prefetchGuideImages: jest.fn() }));

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
}));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
});

jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => ({ executor: {} }),
  useContentDb: () => ({ error: null, ready: false }),
}));

jest.mock('../data/usePrayerFiqhContent', () => ({
  usePrayerFiqhContent: (fallback: unknown) => fallback,
}));

const FIXTURE_TOPICS = [
  { slug: 'fixture-topic-1', position: 1, title: 'FIXTURE topic one', summary: null },
  { slug: 'fixture-topic-2', position: 2, title: 'FIXTURE topic two', summary: null },
];
let mockFiqhAvailable = true;

jest.mock('../data/usePrayerFiqhGuide', () => ({
  usePrayerFiqhGuide: (index: number) => {
    const topic = mockFiqhAvailable ? FIXTURE_TOPICS[index] : undefined;
    return {
      ready: true,
      available: mockFiqhAvailable,
      topics: mockFiqhAvailable ? FIXTURE_TOPICS : [],
      topic:
        topic === undefined
          ? null
          : {
              ...topic,
              items: [
                {
                  slug: `${topic.slug}-item`,
                  kind: 'note',
                  position: 1,
                  title: null,
                  body: `FIXTURE body of ${topic.title} — not a ruling`,
                  references: [],
                  children: [],
                },
              ],
            },
    };
  },
}));

const NEXT = 'الخطوة التالية';

async function pressNext(times: number) {
  for (let i = 0; i < times; i += 1) {
    await fireEvent.press(screen.getByRole('button', { name: NEXT }));
  }
}

describe('PrayerGuideScreen', () => {
  beforeEach(() => {
    jest.mocked(router.back).mockClear();
    jest.mocked(router.push).mockClear();
  });

  it('opens on the first wudu step, with the previous control disabled', async () => {
    await renderUi(<PrayerGuideScreen />);

    expect(screen.getByTestId('screen-prayer-guide')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'النية والتسمية' })).toBeOnTheScreen();
    expect(screen.getByText('الخطوة ١')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'الخطوة السابقة' }).props.accessibilityState?.disabled).toBe(true);
  });

  it('moves across the wudu to salah boundary and back', async () => {
    await renderUi(<PrayerGuideScreen />);

    await pressNext(9);
    // The last wudu step leads «إلى الصلاة».
    expect(screen.getByRole('header', { name: 'بعد الوضوء' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'إلى الصلاة' }));
    expect(screen.getByRole('header', { name: 'تكبيرة الإحرام' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'الصلاة', selected: true })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'الخطوة السابقة' }));
    expect(screen.getByRole('header', { name: 'بعد الوضوء' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'الوضوء', selected: true })).toBeOnTheScreen();
  });

  it('starts the salah part at its first step when the part is switched', async () => {
    await renderUi(<PrayerGuideScreen />);

    await pressNext(3);
    await fireEvent.press(screen.getByRole('tab', { name: 'الصلاة' }));
    expect(screen.getByRole('header', { name: 'تكبيرة الإحرام' })).toBeOnTheScreen();
    expect(screen.getByText('الخطوة ١')).toBeOnTheScreen();
  });

  it('opens the surah in the reader from the surah row', async () => {
    await renderUi(<PrayerGuideScreen />);

    await fireEvent.press(screen.getByRole('tab', { name: 'الصلاة' }));
    await pressNext(2);
    expect(screen.getByRole('header', { name: 'قراءة الفاتحة' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'افتح سورة الفاتحة في المصحف' }));
    expect(router.push).toHaveBeenLastCalledWith('/read/1:1');
  });

  it('jumps to a step from the step strip', async () => {
    await renderUi(<PrayerGuideScreen />);

    await fireEvent.press(screen.getByRole('tab', { name: 'الصلاة' }));
    await fireEvent.press(screen.getByRole('tab', { name: '١٧ سنن القراءة' }));
    expect(screen.getByRole('header', { name: 'سنن القراءة' })).toBeOnTheScreen();
    expect(screen.getByTestId('prayer-guide-sunnah')).toBeOnTheScreen();
  });

  it('closes the guide from the last salah step', async () => {
    await renderUi(<PrayerGuideScreen />);

    await fireEvent.press(screen.getByRole('tab', { name: 'الصلاة' }));
    await pressNext(16);
    expect(screen.getByText('تم')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'تم' }));
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('shows the transliteration in English only', async () => {
    await renderUi(<PrayerGuideScreen />, { locale: 'en' });

    await fireEvent.press(screen.getByRole('tab', { name: 'Prayer' }));
    expect(screen.getByText(GUIDE_TEXTS.takbir.transliteration)).toBeOnTheScreen();
  });

  it('keeps the transliteration out of the Arabic interface', async () => {
    await renderUi(<PrayerGuideScreen />);

    await fireEvent.press(screen.getByRole('tab', { name: 'الصلاة' }));
    expect(screen.queryByText(GUIDE_TEXTS.takbir.transliteration)).toBeNull();
    expect(within(screen.getByTestId('prayer-guide-say-takbir')).getByText(GUIDE_TEXTS.takbir.arabic)).toBeOnTheScreen();
  });

  it('puts wiping over khuffs inside the washing-the-feet step', async () => {
    await renderUi(<PrayerGuideScreen />);

    await pressNext(8);
    expect(screen.getByRole('header', { name: 'غسل القدمين' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'المسح على الخفين' })).toBeOnTheScreen();
    expect(screen.getByTestId('prayer-guide-khuff')).toBeOnTheScreen();
  });

  it('shows أحكام like the other parts: topic strip, one topic per page, progress and the bottom row', async () => {
    mockFiqhAvailable = true;
    await renderUi(<PrayerGuideScreen />);

    await fireEvent.press(screen.getByRole('tab', { name: 'أحكام' }));
    const strip = screen.getByTestId('prayer-guide-step-strip');
    expect(within(strip).getAllByRole('tab')).toHaveLength(2);
    expect(screen.getByText('١ من ٢')).toBeOnTheScreen();
    expect(screen.getByText('الموضوع ١')).toBeOnTheScreen();
    expect(screen.getByTestId('prayer-fiqh-source')).toHaveTextContent('المصدر: محاضرات فقه الصلاة / د سعد الخثلان');
    expect(screen.getByRole('header', { name: 'FIXTURE topic one' })).toBeOnTheScreen();
    expect(screen.getByText('FIXTURE body of FIXTURE topic one — not a ruling')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'افتح أحكام الصلاة' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'الموضوع التالي' }));
    expect(screen.getByRole('header', { name: 'FIXTURE topic two' })).toBeOnTheScreen();
    expect(screen.getByText('٢ من ٢')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'الخطوة السابقة' }));
    expect(screen.getByRole('header', { name: 'FIXTURE topic one' })).toBeOnTheScreen();

    await fireEvent.press(within(strip).getByRole('tab', { name: '٢ FIXTURE topic two' }));
    await fireEvent.press(screen.getByRole('button', { name: 'تم' }));
    expect(router.back).toHaveBeenCalled();
  });

  it('shows the unavailable state in أحكام when the pack is not installed', async () => {
    mockFiqhAvailable = false;
    await renderUi(<PrayerGuideScreen />);

    await fireEvent.press(screen.getByRole('tab', { name: 'أحكام' }));
    expect(screen.getByTestId('prayer-fiqh-unavailable')).toBeOnTheScreen();
    expect(screen.queryByTestId('prayer-guide-step-strip')).toBeNull();
    expect(screen.getByRole('button', { name: 'تم' })).toBeOnTheScreen();
    mockFiqhAvailable = true;
  });

  it('shows the four parts in order, with النوافل between الصلاة and أحكام', async () => {
    await renderUi(<PrayerGuideScreen />);

    const tabs = within(screen.getByTestId('prayer-guide-parts')).getAllByRole('tab');
    expect(tabs.map((tab) => tab.props.testID)).toEqual([
      'prayer-guide-parts-wudu',
      'prayer-guide-parts-salah',
      'prayer-guide-parts-nafl',
      'prayer-guide-parts-fiqh',
    ]);
    expect(screen.getByRole('tab', { name: 'النوافل' })).toBeOnTheScreen();
  });

  it('opens النوافل on istikhara, with its text and the Bukhari 1166 reference that opens the reader', async () => {
    await renderUi(<PrayerGuideScreen />);

    await fireEvent.press(screen.getByRole('tab', { name: 'النوافل' }));
    expect(screen.getByRole('header', { name: 'صلاة الاستخارة' })).toBeOnTheScreen();
    expect(within(screen.getByTestId('prayer-guide-say-istikhara')).getByText(GUIDE_TEXTS.istikhara.arabic)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('prayer-guide-ref-bukhari-1166'));
    expect(router.push).toHaveBeenLastCalledWith('/hadith/bukhari/hadith/1166');
  });

  it('shows no drawing and no count in النوافل: they are separate prayers, not steps', async () => {
    await renderUi(<PrayerGuideScreen />);
    expect(screen.getByTestId('prayer-guide-top-bar-progress')).toBeOnTheScreen();
    expect(screen.getByTestId('prayer-guide-sketch')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('tab', { name: 'النوافل' }));
    for (const title of ['صلاة الاستخارة', 'صلاة الحاجة']) {
      await fireEvent.press(screen.getByRole('tab', { name: title }));
      expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
      expect(screen.queryByTestId('prayer-guide-top-bar-progress')).toBeNull();
      expect(screen.queryByTestId('prayer-guide-sketch')).toBeNull();
      expect(screen.queryByText(/^الخطوة [٠-٩]/)).toBeNull();
      expect(screen.getByRole('button', { name: 'السابق' })).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'الخطوة السابقة' })).toBeNull();
    }
  });

  it('shows the prayer of need after istikhara, with its Ibn Majah 1385 reference', async () => {
    await renderUi(<PrayerGuideScreen />);

    await fireEvent.press(screen.getByRole('tab', { name: 'النوافل' }));
    await fireEvent.press(screen.getByRole('button', { name: 'صلاة الحاجة' }));
    expect(screen.getByRole('header', { name: 'صلاة الحاجة' })).toBeOnTheScreen();
    expect(within(screen.getByTestId('prayer-guide-say-hajah')).getByText(GUIDE_TEXTS.hajah.arabic)).toBeOnTheScreen();
    expect(screen.getByText('سنن ابن ماجه · ١٣٨٥')).toBeOnTheScreen();
  });

  it('shows the Arabic-source note in English when the prayer of need has no translation', async () => {
    await renderUi(<PrayerGuideScreen />, { locale: 'en' });

    await fireEvent.press(screen.getByRole('tab', { name: 'Voluntary' }));
    await fireEvent.press(screen.getByRole('button', { name: 'The prayer of need' }));
    expect(screen.getByRole('header', { name: 'The prayer of need' })).toBeOnTheScreen();
    expect(screen.getByText('Arabic source text')).toBeOnTheScreen();
  });
});

describe('PrayerGuideScreen guide use', () => {
  beforeEach(() => {
    jest.mocked(reportOncePerDay).mockClear();
  });

  it('marks the wudu guide once a day when its last step is reached', async () => {
    await renderUi(<PrayerGuideScreen />);
    expect(reportOncePerDay).not.toHaveBeenCalledWith('guide:wudu');
    for (let step = 0; step < 9; step += 1) {
      await fireEvent.press(screen.getByRole('button', { name: NEXT }));
    }
    expect(reportOncePerDay).toHaveBeenCalledWith('guide:wudu');
  });
});
