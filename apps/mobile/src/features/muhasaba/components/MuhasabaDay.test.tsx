import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import ar from '@/core/i18n/locales/ar.json';
import en from '@/core/i18n/locales/en.json';

import { buildDay } from '../data/day';
import { MUHASABA_ITEMS } from '../data/items';
import { DEFAULT_MUHASABA_SETTINGS } from '../data/settings';
import { MuhasabaDay } from './MuhasabaDay';

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const NONE = new Map<string, number>();
const AVAILABLE = { azkar: true, duas: true };
const thursday = buildDay({ date: '2026-12-24', settings: DEFAULT_MUHASABA_SETTINGS, hijri: null, marks: new Map(), known: new Set() });

describe('MuhasabaDay', () => {
  it('opens the first unfinished section, and another when it is pressed', async () => {
    const view = await renderUi(<MuhasabaDay available={AVAILABLE} day={thursday} isToday onChange={jest.fn()} table="men" totals={NONE} />);
    expect(view.getByTestId('muhasaba-item-fajr')).toBeOnTheScreen();
    expect(view.queryByTestId('muhasaba-item-asr')).toBeNull();
    await fireEvent.press(view.getByRole('button', { name: /^العصر/ }));
    expect(view.getByTestId('muhasaba-item-asr')).toBeOnTheScreen();
  });

  it('explains a deed from its «i», without ticking it', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<MuhasabaDay available={AVAILABLE} day={thursday} isToday onChange={onChange} table="women" totals={NONE} />);
    await fireEvent.press(view.getByRole('button', { name: 'ما معنى «صلاة الفجر»؟' }));
    expect(view.getByTestId('muhasaba-about-text')).toHaveTextContent('أداء صلاة الفجر في وقتها.');
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each(MUHASABA_ITEMS.map((item) => item.key))('has a meaning for %s in both languages', (key) => {
    for (const file of [ar, en]) {
      expect((file.muhasaba.about.items as Record<string, string>)[key]).toBeTruthy();
    }
  });

  it('gives the deed and its new state', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<MuhasabaDay available={AVAILABLE} day={thursday} isToday={false} onChange={onChange} table="men" totals={NONE} />);
    await fireEvent.press(view.getByTestId('muhasaba-item-fajr'));
    expect(onChange).toHaveBeenCalledWith('fajr', true);
  });
});
