import { fireEvent, waitFor, within } from '@testing-library/react-native';

import { featureComponentLiterals } from '../../../../jest/ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';
import { rangeUnits, unitRange, type KhatmaRange } from '../khatma-range';

import { KhatmaRangeSheet } from './KhatmaRangeSheet';

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));

jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => ({ executor: {} }),
}));

jest.mock('../khatma-range', () => {
  const actual = jest.requireActual<typeof import('../khatma-range')>('../khatma-range');
  return {
    ...actual,
    rangeUnits: jest.fn(() => null),
    unitRange: jest.fn((_executor: unknown, _unit: string, from: number, to: number) => ({
      endVerseId: to,
      startVerseId: from,
    })),
    versePlace: jest.fn(() => 'مكان'),
  };
});

jest.mock('../plan-bounds', () => ({
  resolvePlanBounds: () => ({ endPage: 604, pagesTotal: 604, startPage: 1 }),
}));

jest.mock('@/features/reader/data/chapters', () => ({
  ...jest.requireActual('@/features/reader/data/chapters'),
  listChapters: () =>
    Array.from({ length: 114 }, (_, index) => ({
      id: index + 1,
      nameArabic: `سورة ${index + 1}`,
      nameSimple: `Surah ${index + 1}`,
    })),
}));

const WHOLE: KhatmaRange = { endVerseId: 6236, startVerseId: 1 };
const JUZ_2_3: KhatmaRange = { endVerseId: 3, startVerseId: 2 };

function juzExact(from: number, to: number) {
  jest.mocked(rangeUnits).mockImplementation((_executor, unit) => (unit === 'juz' ? { from, to } : null));
}

describe('KhatmaRangeSheet', () => {
  beforeEach(() => {
    jest.mocked(rangeUnits).mockImplementation(() => null);
    jest.mocked(unitRange).mockClear();
  });

  it.each(locales)('opens on the whole mushaf for a whole range and summarises it (%s)', async (locale) => {
    const onDone = jest.fn();
    const view = await renderUi(<KhatmaRangeSheet onClose={jest.fn()} onDone={onDone} value={WHOLE} />, { locale });

    expect(view.getByRole('header', { name: locale === 'ar' ? 'ما تقرؤه' : 'What you read' })).toBeOnTheScreen();
    expect(view.getByRole('tab', { name: locale === 'ar' ? 'كاملًا' : 'Whole' }).props.accessibilityState).toMatchObject({ selected: true });
    expect(view.queryByTestId('khatma-range-from')).toBeNull();
    expect(view.getByText(locale === 'ar' ? /٦٠٤ صفحات? · من/ : /604 pages · From/)).toBeOnTheScreen();

    await fireEvent.press(view.getByTestId('khatma-range-done'));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(WHOLE));
  });

  it('opens on the juz of an exact juz range and returns the new range on Done', async () => {
    juzExact(2, 3);
    const onDone = jest.fn();
    const view = await renderUi(<KhatmaRangeSheet onClose={jest.fn()} onDone={onDone} value={JUZ_2_3} />);

    expect(view.getByRole('tab', { name: 'أجزاء' }).props.accessibilityState).toMatchObject({ selected: true });
    expect(within(view.getByTestId('khatma-range-from')).getByText('الجزء ٢')).toBeOnTheScreen();
    expect(within(view.getByTestId('khatma-range-to')).getByText('الجزء ٣')).toBeOnTheScreen();

    await fireEvent.press(view.getByTestId('khatma-range-done'));
    expect(unitRange).toHaveBeenLastCalledWith({}, 'juz', 2, 3);
    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ endVerseId: 3, startVerseId: 2 }));
  });

  it('moves to up to a later from, so to is never before from', async () => {
    juzExact(2, 3);
    const onDone = jest.fn();
    const view = await renderUi(<KhatmaRangeSheet onClose={jest.fn()} onDone={onDone} value={JUZ_2_3} />);

    await fireEvent.press(view.getByTestId('khatma-range-from'));
    await fireEvent.press(view.getByTestId('khatma-range-choices-6'));

    expect(within(view.getByTestId('khatma-range-from')).getByText('الجزء ٦')).toBeOnTheScreen();
    expect(within(view.getByTestId('khatma-range-to')).getByText('الجزء ٦')).toBeOnTheScreen();
    await fireEvent.press(view.getByTestId('khatma-range-done'));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ endVerseId: 6, startVerseId: 6 }));
  });

  it('moves from down to an earlier to', async () => {
    juzExact(2, 3);
    const onDone = jest.fn();
    const view = await renderUi(<KhatmaRangeSheet onClose={jest.fn()} onDone={onDone} value={JUZ_2_3} />);

    await fireEvent.press(view.getByTestId('khatma-range-to'));
    await fireEvent.press(view.getByTestId('khatma-range-choices-1'));

    expect(within(view.getByTestId('khatma-range-from')).getByText('الجزء ١')).toBeOnTheScreen();
    expect(within(view.getByTestId('khatma-range-to')).getByText('الجزء ١')).toBeOnTheScreen();
  });

  it('lists the 114 surahs by name for the surah mode', async () => {
    juzExact(2, 3);
    const view = await renderUi(<KhatmaRangeSheet onClose={jest.fn()} onDone={jest.fn()} value={JUZ_2_3} />);

    await fireEvent.press(view.getByRole('tab', { name: 'سور' }));
    await fireEvent.press(view.getByTestId('khatma-range-from'));

    expect(view.getByTestId('khatma-range-choices-114')).toHaveTextContent('سورة 114');
    expect(view.getAllByRole('button', { selected: true })).toHaveLength(1);
  });

  it('opens on whole for a range that is not whole juz, and keeps it unless the reader changes it', async () => {
    const mid: KhatmaRange = { endVerseId: 40, startVerseId: 7 };
    const onDone = jest.fn();
    const view = await renderUi(<KhatmaRangeSheet onClose={jest.fn()} onDone={onDone} value={mid} />);

    expect(view.getByRole('tab', { name: 'كاملًا' }).props.accessibilityState).toMatchObject({ selected: true });
    await fireEvent.press(view.getByTestId('khatma-range-done'));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(mid));
  });

  it('closes without a change on cancel', async () => {
    const onClose = jest.fn();
    const onDone = jest.fn();
    const view = await renderUi(<KhatmaRangeSheet onClose={onClose} onDone={onDone} value={WHOLE} />);

    await fireEvent.press(view.getByTestId('khatma-range-cancel'));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onDone).not.toHaveBeenCalled();
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/khatma/components/KhatmaRangeSheet.tsx')).toEqual([]);
  });
});
