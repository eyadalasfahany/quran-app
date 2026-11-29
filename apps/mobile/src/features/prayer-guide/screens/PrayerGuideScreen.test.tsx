import { fireEvent, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderUi } from '../../../../jest/render-ui';
import { GUIDE_TEXTS } from '../data/texts';
import { PrayerGuideScreen } from './PrayerGuideScreen';

// Illustrations come from R2 and the device's files; the screen tests use a ready image.
jest.mock('../hooks/useGuideImage', () => ({ useGuideImage: () => ({ status: 'ready', uri: 'file:///guide.webp' }) }));
jest.mock('../data/images', () => ({ prefetchGuideImages: jest.fn() }));

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
}));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
});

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
});
