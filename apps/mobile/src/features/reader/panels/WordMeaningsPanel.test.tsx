import { fireEvent } from '@testing-library/react-native';

import { themes } from '@/core/theme';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import type { WordRecord } from '../data/words';
import type { WordMeaningEntry as WordMeaningRecord, WordMeaningSpan } from './word-meanings-data';
import { WordMeaningsPanel } from './WordMeaningsPanel';

// Invented placeholder rows (ADR 0123 tests): Latin words and «معنى» meanings only.
const WORDS: WordRecord[] = [
  { verseId: 1, position: 1, charType: 'word', textUthmani: 'كلمة', textImlaei: 'كلمة' },
  { verseId: 1, position: 2, charType: 'word', textUthmani: 'أ', textImlaei: 'أ' },
  { verseId: 1, position: 3, charType: 'word', textUthmani: 'ب', textImlaei: 'ب' },
  { verseId: 1, position: 4, charType: 'word', textUthmani: 'ج', textImlaei: 'ج' },
];

const ENTRIES: WordMeaningRecord[] = [
  { word: 'WORD ONE', meaning: 'معنى أول', verseId: 1, ordinal: 1, firstVerseId: 1, firstPosition: 2, lastVerseId: 1, lastPosition: 2 },
  { word: 'WORD TWO', meaning: 'معنى ثان', verseId: 1, ordinal: 2, firstVerseId: 1, firstPosition: 4, lastVerseId: 1, lastPosition: 4 },
];

// The first entry covers word 2; a span that runs into the next ayah starts at word 4 here.
const SPANS: WordMeaningSpan[] = [
  ...ENTRIES.map(({ firstVerseId, firstPosition, lastVerseId, lastPosition }) => ({ firstVerseId, firstPosition, lastVerseId, lastPosition })),
];

function renderPanel(overrides: Partial<Parameters<typeof WordMeaningsPanel>[0]> = {}, locale: 'ar' | 'en' = 'ar') {
  const props: Parameters<typeof WordMeaningsPanel>[0] = {
    entries: ENTRIES,
    installed: true,
    onNext: jest.fn(),
    onPrevious: jest.fn(),
    onRetry: jest.fn(),
    spans: SPANS,
    syncing: false,
    textUthmani: 'كلمة أ ب ج',
    verseId: 1,
    verseNumber: 1,
    words: WORDS,
    ...overrides,
  };
  return { props, view: renderUi(<WordMeaningsPanel {...props} testID="meanings" />, { locale }) };
}

describe('WordMeaningsPanel', () => {
  it('lists one entry per word in ordinal order, with the word and its meaning', async () => {
    const { view } = renderPanel();
    const screen = await view;

    expect(screen.getByTestId('meanings-entries').props.accessibilityRole).toBe('list');
    expect(screen.getByTestId('meanings-entry-1').props.accessibilityLabel).toBe('WORD ONE، معنى أول');
    expect(screen.getByTestId('meanings-entry-2').props.accessibilityLabel).toBe('WORD TWO، معنى ثان');
  });

  it('shades the words its entries cover in the ayah card, and leaves the rest plain', async () => {
    const { view } = renderPanel();
    const screen = await view;

    expect(flatStyle(screen.getByTestId('meanings-ayah-block-marked-2').props.style)).toMatchObject({
      backgroundColor: themes.light.colors.highlightGold,
    });
    expect(flatStyle(screen.getByTestId('meanings-ayah-block-marked-4').props.style)).toMatchObject({
      backgroundColor: themes.light.colors.highlightGold,
    });
    expect(screen.queryByTestId('meanings-ayah-block-marked-1')).toBeNull();
  });

  it('shows the placeholder lines, not the list, until the pack is installed', async () => {
    const { view } = renderPanel({ installed: false, syncing: true, entries: [] });
    const screen = await view;

    const loading = screen.getByTestId('meanings-loading');
    expect(loading.props.accessibilityLabel).toBe('جارٍ التحميل');
    expect(loading.props.accessibilityState).toEqual({ busy: true });
    expect(screen.queryByTestId('meanings-none')).toBeNull();
    expect(screen.queryByTestId('meanings-entries')).toBeNull();
  });

  it('says so when the ayah has no entry', async () => {
    const { view } = renderPanel({ entries: [], spans: [] });
    const screen = await view;

    expect(screen.getByTestId('meanings-none').props.children).toBe('لا توجد كلمات غريبة مشروحة في هذه الآية');
    expect(screen.queryByTestId('meanings-loading')).toBeNull();
  });

  it.each(locales)('shows the credit line in %s', async (locale) => {
    const { view } = renderPanel({}, locale);
    const screen = await view;

    expect(screen.getByTestId('meanings-source').props.children).toBe(
      locale === 'ar'
        ? 'المصدر: الميسر في غريب القرآن الكريم، مجمع الملك فهد لطباعة المصحف الشريف، عبر منصة إتقان (CC BY-NC-ND)'
        : 'Source: Al-Muyassar fi Gharib al-Quran, King Fahd Complex, via Itqan (CC BY-NC-ND)',
    );
  });

  it('calls onNext and onPrevious from the ayah stepper', async () => {
    const { props, view } = renderPanel();
    const screen = await view;

    await fireEvent.press(screen.getByTestId('meanings-steps-next'));
    await fireEvent.press(screen.getByTestId('meanings-steps-previous'));

    expect(props.onNext).toHaveBeenCalledTimes(1);
    expect(props.onPrevious).toHaveBeenCalledTimes(1);
  });

  it('keeps the ayah label for screen readers and the Uthmani text in the card', async () => {
    const { view } = renderPanel({ ayahLabel: 'كلمة أ ب ج، الآية ١' });
    const screen = await view;

    expect(screen.getByTestId('meanings-ayah').props.accessibilityLabel).toBe('كلمة أ ب ج، الآية ١');
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/reader/panels/WordMeaningsPanel.tsx')).toEqual([]);
  });

  it("shows an entry's words from the app's Quran text when they are given, and the book's quote otherwise", async () => {
    const { view } = renderPanel({
      entries: [{ ...ENTRIES[0]!, quran: { uthmani: 'أ', imlaei: 'أ' } }, { ...ENTRIES[1]!, quran: null }],
    });
    const screen = await view;

    expect(screen.getByTestId('meanings-entry-1-word')).toHaveTextContent('أ');
    expect(screen.getByTestId('meanings-entry-2-word')).toHaveTextContent('WORD TWO');
  });
});
