// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { act, fireEvent } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { REVEAL_STEP_MS } from '@/core/theme/motion';

import { renderUi } from '../../../../jest/render-ui';
import type { FiqhQuote, FiqhSection } from '../api/fiqh-api';

import { FiqhChatSection } from './FiqhChatSection';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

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
  };
}

const ANSWERED: FiqhSection = {
  branch: 'hanafi',
  status: 'answered',
  quotes: [quote(1, 'نص تجريبي ١ — ليس حكمًا'), quote(2, 'نص تجريبي ٢ — ليس حكمًا')],
  nearest: [],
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

  it('shows the nearest places as chips with no button role', async () => {
    const view = await renderUi(<FiqhChatSection onOpen={() => undefined} onRevealed={() => undefined} reveal={false} section={NEAREST} />);

    expect(view.getByText('لم نجد نصًا صريحًا في كتب المذهب. أقرب المواضع:')).toBeOnTheScreen();
    expect(view.getByText('كتاب تجريبي — ٧/٤٠')).toBeOnTheScreen();
    expect(view.queryByRole('button', { name: 'فتح المقطع: كتاب تجريبي — ٧/٤٠' })).toBeNull();
  });

  it('shows the dev lines for an error and for rejected or dropped counts', async () => {
    const section: FiqhSection = { ...ANSWERED, error: 'خطأ تجريبي', counts: { dropped: 2, rejected: 1 } };
    const view = await renderUi(<FiqhChatSection onOpen={() => undefined} onRevealed={() => undefined} reveal={false} section={section} testID="sec" />);

    expect(view.getByText('خطأ الفرع: خطأ تجريبي')).toBeOnTheScreen();
    expect(view.getByText('مرفوض ١ · مستبعد ٢')).toBeOnTheScreen();
  });

  it('renders in English', async () => {
    const view = await renderUi(<FiqhChatSection onOpen={() => undefined} onRevealed={() => undefined} reveal={false} section={NONE} />, { locale: 'en' });

    expect(view.getByText('Maliki')).toBeOnTheScreen();
    expect(view.getByText('No passage found in this school')).toBeOnTheScreen();
  });

  it('draws in theme tokens, not raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhChatSection.tsx')).toEqual([]);
  });
});
