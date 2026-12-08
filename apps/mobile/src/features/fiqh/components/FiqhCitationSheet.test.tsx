// Production fiqh tab (ADR 0107), frame FiqhCitationSheet in screens/frames/fiqh.
import { act, fireEvent } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { renderUi } from '../../../../jest/render-ui';
import type { FiqhQuote } from '../api/fiqh-api';

import { FiqhCitationSheet } from './FiqhCitationSheet';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof import('react-native-reanimated')>('react-native-reanimated');
  return { __esModule: true, ...actual, default: actual.default, useReducedMotion: jest.fn(() => false) };
});

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 34, left: 0, right: 0, top: 47 }) };
});

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  useIsFocused: jest.fn(() => true),
}));

// The sheet slides away before onClose runs (ADR 0013): let the animation finish.
async function settle() {
  await act(async () => {
    jest.advanceTimersByTime(3000);
  });
}

// Placeholder citation data (ADR 0106): no real book, passage or page.
function quote(overrides: Partial<FiqhQuote> = {}): FiqhQuote {
  return {
    number: 1,
    quote: 'نص تجريبي ١ — ليس حكمًا',
    passage_id: 'p1',
    citation: 'كتاب تجريبي ٣/١٢٤',
    book: 'كتاب تجريبي',
    author: 'مؤلف تجريبي',
    volume: 3,
    page_start: 124,
    page_end: 124,
    url: '',
    focus: null,
    links: [],
    ...overrides,
  };
}

describe('FiqhCitationSheet', () => {
  beforeEach(() => {
    jest.mocked(useReducedMotion).mockReturnValue(false);
  });

  it('shows nothing while no quote is open', async () => {
    const view = await renderUi(<FiqhCitationSheet onClose={() => undefined} quote={null} />);

    expect(view.queryByRole('dialog')).toBeNull();
    expect(view.queryByRole('button', { name: 'إغلاق' })).toBeNull();
  });

  it('shows the book, its volume and page, the label and the quoted passage', async () => {
    const view = await renderUi(<FiqhCitationSheet onClose={() => undefined} quote={quote()} />);

    expect(view.getByText('كتاب تجريبي')).toBeOnTheScreen();
    expect(view.getByText('الجزء ٣ · ص ١٢٤')).toBeOnTheScreen();
    expect(view.getByText('المقطع المستشهد به')).toBeOnTheScreen();
    expect(view.getByText('«نص تجريبي ١ — ليس حكمًا»')).toBeOnTheScreen();
  });

  it('shows a page range across two pages', async () => {
    const view = await renderUi(<FiqhCitationSheet onClose={() => undefined} quote={quote({ page_end: 126 })} />);

    expect(view.getByText('الجزء ٣ · ص ١٢٤–١٢٦')).toBeOnTheScreen();
  });

  it('shows only the page when there is no volume', async () => {
    const view = await renderUi(<FiqhCitationSheet onClose={() => undefined} quote={quote({ volume: null })} />);

    expect(view.getByText('ص ١٢٤')).toBeOnTheScreen();
  });

  it('omits the volume and page line when both are missing', async () => {
    const view = await renderUi(<FiqhCitationSheet onClose={() => undefined} quote={quote({ volume: null, page_start: null, page_end: null })} />);

    expect(view.queryByText(/^(الجزء|ص) /)).toBeNull();
  });

  it('closes with the labelled close button', async () => {
    const onClose = jest.fn();
    const view = await renderUi(<FiqhCitationSheet onClose={onClose} quote={quote()} />);

    jest.useFakeTimers();
    await fireEvent.press(view.getByRole('button', { name: 'إغلاق' }));
    await settle();
    jest.useRealTimers();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on a tap on the dimmed scrim', async () => {
    const onClose = jest.fn();
    const view = await renderUi(<FiqhCitationSheet onClose={onClose} quote={quote()} testID="sheet" />);

    jest.useFakeTimers();
    await fireEvent.press(view.getByTestId('sheet-backdrop', { includeHiddenElements: true }));
    await settle();
    jest.useRealTimers();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders in English', async () => {
    const view = await renderUi(<FiqhCitationSheet onClose={() => undefined} quote={quote()} />, { locale: 'en' });

    expect(view.getByText('Vol. 3 · p. 124')).toBeOnTheScreen();
    expect(view.getByText('The cited passage')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Close' })).toBeOnTheScreen();
  });

  it('shows the passage in a scroll view inside the sheet', async () => {
    const view = await renderUi(<FiqhCitationSheet onClose={() => undefined} quote={quote()} />);

    expect(view.getByTestId('fiqh-citation-sheet-scroll')).toBeOnTheScreen();
  });

  it('labels a nearest place as not an answer', async () => {
    const view = await renderUi(<FiqhCitationSheet nearest onClose={() => undefined} quote={quote()} />);

    expect(view.getByText('أقرب موضع وجدناه — ليس جوابًا صريحًا')).toBeOnTheScreen();
    expect(view.queryByText('النص المستشهد به')).toBeNull();
  });

  it('renders nothing without a quote', async () => {
    const view = await renderUi(<FiqhCitationSheet onClose={() => undefined} quote={null} />);

    expect(view.queryByTestId('fiqh-citation-sheet')).toBeNull();
  });

  it('draws in theme tokens, not raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhCitationSheet.tsx')).toEqual([]);
  });
});
