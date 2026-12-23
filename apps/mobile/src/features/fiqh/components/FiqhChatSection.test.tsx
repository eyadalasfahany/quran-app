import { act, fireEvent } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { REVEAL_STEP_MS } from '@/core/theme/motion';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import type { FiqhQuote, FiqhSection } from '../api/fiqh-api';

import { FiqhChatSection } from './FiqhChatSection';

// The link hooks need the content and hadith databases; the section test only checks how links are wired (ADR 0113).
const mockOpenLink = jest.fn();
jest.mock('../hooks/useOpenFiqhLink', () => ({ useOpenFiqhLink: () => mockOpenLink }));
jest.mock('../hooks/useFiqhLinkLabel', () => ({ useFiqhLinkLabel: () => () => 'آية · تجريبي' }));

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof import('react-native-reanimated')>('react-native-reanimated');
  return { __esModule: true, ...actual, default: actual.default, useReducedMotion: jest.fn(() => false) };
});

const toArabicDigits = (value: number) => String(value).replace(/\d/g, (digit) => ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'][Number(digit)] ?? digit);

// Placeholder passages (ADR 0106): the quote text is a fixture, never a real passage.
function quote(number: number, text: string): FiqhQuote {
  return {
    number,
    quote: text,
    passage_id: `p${number}`,
    citation: `كتاب تجريبي ${toArabicDigits(number)}/١٠`,
    book: 'كتاب تجريبي',
    author: 'مؤلف تجريبي',
    volume: 2,
    page_start: 10,
    page_end: 10,
    url: '',
    focus: null,
    links: [],
  };
}

const ANSWERED: FiqhSection = {
  branch: 'hanafi',
  status: 'answered',
  quotes: [quote(1, 'نص تجريبي ١ — ليس حكمًا'), quote(2, 'نص تجريبي ٢ — ليس حكمًا')],
  nearest: [],
  nearest_passages: [],
  error: null,
  counts: { dropped: 0, rejected: 0 },
};

const NONE: FiqhSection = { ...ANSWERED, branch: 'maliki', status: 'none', quotes: [] };
const NEAREST: FiqhSection = { ...NONE, branch: 'shafii', status: 'nearest', nearest: ['كتاب تجريبي — ٧/٤٠'] };

// Each step is its own async act, so the reveal's effects re-arm the next word between steps (as they do on a device).
async function stepAll() {
  for (let index = 0; index < 500; index += 1) {
    await act(async () => {
      jest.advanceTimersByTime(REVEAL_STEP_MS);
    });
  }
}

describe('FiqhChatSection', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.mocked(useReducedMotion).mockReturnValue(false);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows the heading, every quote in «…» and a citation chip after each, when not revealing', async () => {
    const view = await renderUi(<FiqhChatSection onOpen={() => undefined} onRevealed={() => undefined} reveal={false} section={ANSWERED} />);

    expect(view.getByText('الحنفية')).toBeOnTheScreen();
    expect(view.getByText('«نص تجريبي ١ — ليس حكمًا»')).toBeOnTheScreen();
    expect(view.getByText('«نص تجريبي ٢ — ليس حكمًا»')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'فتح المقطع: كتاب تجريبي ١/١٠' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'فتح المقطع: كتاب تجريبي ٢/١٠' })).toBeOnTheScreen();
  });

  it('opens the passage of the chip that was pressed', async () => {
    const onOpen = jest.fn();
    const view = await renderUi(<FiqhChatSection onOpen={onOpen} onRevealed={() => undefined} reveal={false} section={ANSWERED} />);

    fireEvent.press(view.getByRole('button', { name: 'فتح المقطع: كتاب تجريبي ٢/١٠' }));

    expect(onOpen).toHaveBeenCalledWith(ANSWERED.quotes[1]);
  });

  it('reveals the quotes one after another, each chip after its text, then reports done', async () => {
    const onRevealed = jest.fn();
    const view = await renderUi(<FiqhChatSection onOpen={() => undefined} onRevealed={onRevealed} reveal section={ANSWERED} testID="sec" />);

    expect(view.queryByRole('button', { name: 'فتح المقطع: كتاب تجريبي ١/١٠' })).toBeNull();
    await act(async () => {
      jest.advanceTimersByTime(REVEAL_STEP_MS);
    });
    // Words of the first quote are still arriving; the second quote is not mounted yet.
    expect(view.queryByText('«نص تجريبي ٢ — ليس حكمًا»')).toBeNull();
    await stepAll();

    expect(view.getByRole('button', { name: 'فتح المقطع: كتاب تجريبي ١/١٠' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'فتح المقطع: كتاب تجريبي ٢/١٠' })).toBeOnTheScreen();
    expect(onRevealed).toHaveBeenCalledTimes(1);
  });

  it('does not report done before its last quote has revealed', async () => {
    const onRevealed = jest.fn();
    await renderUi(<FiqhChatSection onOpen={() => undefined} onRevealed={onRevealed} reveal section={ANSWERED} />);

    await act(async () => {
      jest.advanceTimersByTime(REVEAL_STEP_MS);
    });

    expect(onRevealed).not.toHaveBeenCalled();
  });

  it('shows the lead and the none line, then reports done, for a branch without quotes', async () => {
    const onRevealed = jest.fn();
    const view = await renderUi(<FiqhChatSection onOpen={() => undefined} onRevealed={onRevealed} reveal section={NONE} />);

    await stepAll();

    expect(view.getByText('لم نجد نصًا في هذا الفرع')).toBeOnTheScreen();
    expect(onRevealed).toHaveBeenCalledTimes(1);
  });

  it('shows the nearest places as plain chips when an older service sent no passages', async () => {
    const view = await renderUi(<FiqhChatSection onOpen={() => undefined} onRevealed={() => undefined} reveal={false} section={NEAREST} />);

    expect(view.getByText('لم نجد نصًا صريحًا في كتب المذهب. أقرب المواضع:')).toBeOnTheScreen();
    expect(view.getByText('كتاب تجريبي — ٧/٤٠')).toBeOnTheScreen();
    expect(view.queryByRole('button', { name: 'فتح المقطع: كتاب تجريبي — ٧/٤٠' })).toBeNull();
  });

  it('opens a nearest place\'s passage, flagged as nearest, when the service sent it', async () => {
    const onOpen = jest.fn();
    const section: FiqhSection = {
      ...NEAREST,
      nearest_passages: [
        {
          passage_id: 's-1',
          citation: 'كتاب تجريبي — ٧/٤٠',
          book: 'كتاب تجريبي',
          author: 'مؤلف تجريبي',
          volume: 7,
          page_start: 40,
          page_end: 40,
          url: '',
          text: 'نص تجريبي — ليس حكمًا',
        },
      ],
    };
    const view = await renderUi(<FiqhChatSection onOpen={onOpen} onRevealed={() => undefined} reveal={false} section={section} />);

    await fireEvent.press(view.getByRole('button', { name: 'فتح المقطع: كتاب تجريبي — ٧/٤٠' }));

    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ quote: 'نص تجريبي — ليس حكمًا', passage_id: 's-1' }), true);
  });

  it('renders in English', async () => {
    const view = await renderUi(<FiqhChatSection onOpen={() => undefined} onRevealed={() => undefined} reveal={false} section={NONE} />, { locale: 'en' });

    expect(view.getByText('Maliki')).toBeOnTheScreen();
    expect(view.getByText('No passage found in this school')).toBeOnTheScreen();
  });

  describe('answer focus (ADR 0110)', () => {
    // Placeholder passage: the focus is the first two words (code points 0..9 of the passage, end exclusive).
    const WITH_FOCUS: FiqhSection = {
      ...ANSWERED,
      quotes: [{ ...quote(1, 'نص تجريبي ١ — ليس حكمًا'), focus: { start: 0, end: 9 } }, quote(2, 'نص تجريبي ٢ — ليس حكمًا')],
    };

    it('draws the answer part of a quote in the normal ink, the rest muted, with the guillemet counted as the prefix', async () => {
      const view = await renderUi(<FiqhChatSection onOpen={() => undefined} onRevealed={() => undefined} reveal={false} section={WITH_FOCUS} testID="sec" />);

      const runs = view.getByTestId('sec-quote-0').props.children as { props: { children: string } }[];
      expect(runs.map((run) => run.props.children)).toEqual(['«', 'نص تجريبي', ' ١ — ليس حكمًا»']);
      // The accessible label is still the whole quote.
      expect(view.getByLabelText('«نص تجريبي ١ — ليس حكمًا»')).toBeOnTheScreen();
    });

    it('passes no runs for a quote with no focus field (a turn saved before ADR 0110)', async () => {
      const legacy: FiqhSection = {
        ...ANSWERED,
        quotes: [{ ...quote(1, 'نص تجريبي ١ — ليس حكمًا'), focus: undefined as unknown as null }],
      };
      const view = await renderUi(<FiqhChatSection onOpen={() => undefined} onRevealed={() => undefined} reveal={false} section={legacy} testID="sec" />);

      expect(view.getByTestId('sec-quote-0').props.children).toBe('«نص تجريبي ١ — ليس حكمًا»');
    });

    it('passes no runs for a quote whose focus is null', async () => {
      const view = await renderUi(<FiqhChatSection onOpen={() => undefined} onRevealed={() => undefined} reveal={false} section={ANSWERED} testID="sec" />);

      expect(view.getByTestId('sec-quote-0').props.children).toBe('«نص تجريبي ١ — ليس حكمًا»');
    });
  });

  it('draws in theme tokens, not raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhChatSection.tsx')).toEqual([]);
  });
});

describe('FiqhChatSection links (ADR 0113)', () => {
  // Placeholder link: the first two code points of the quote (the words «نص»), a verse of a placeholder surah.
  const LINK = {
    kind: 'ayah' as const,
    start: 0,
    end: 2,
    verse_key: '1:1',
    collection: null,
    hadith_number: null,
  };
  const WITH_LINK: FiqhSection = {
    ...ANSWERED,
    quotes: [{ ...quote(1, 'نص تجريبي ١ — ليس حكمًا'), links: [LINK] }],
  };

  beforeEach(() => {
    jest.useFakeTimers();
    mockOpenLink.mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows the linked words as a link and a button under the quote', async () => {
    const view = await renderUi(<FiqhChatSection onOpen={() => undefined} onRevealed={() => undefined} reveal={false} section={WITH_LINK} />);

    expect(view.getByRole('link', { name: 'آية · تجريبي' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'آية · تجريبي' })).toBeOnTheScreen();
  });

  it('opens the link through the open handler, from its button', async () => {
    const view = await renderUi(<FiqhChatSection onOpen={() => undefined} onRevealed={() => undefined} reveal={false} section={WITH_LINK} />);

    fireEvent.press(view.getByRole('button', { name: 'آية · تجريبي' }));

    expect(mockOpenLink).toHaveBeenCalledWith(LINK);
  });

  it('shows no link and no button for an old answer with no links', async () => {
    const view = await renderUi(<FiqhChatSection onOpen={() => undefined} onRevealed={() => undefined} reveal={false} section={ANSWERED} />);

    expect(view.queryByRole('link')).toBeNull();
    expect(view.queryByRole('button', { name: 'آية · تجريبي' })).toBeNull();
  });
});
