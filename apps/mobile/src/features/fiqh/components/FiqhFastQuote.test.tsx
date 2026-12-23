// One passage of a fast answer (frame FiqhFastAnswer, ADR 0114). Placeholder text only (ADR 0106).
import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';
import type { FiqhQuote } from '../api/fiqh-api';

import { FiqhFastQuote } from './FiqhFastQuote';

function quote(overrides: Partial<FiqhQuote> = {}): FiqhQuote {
  return {
    number: 3,
    quote: 'نص تجريبي ١ — ليس حكمًا',
    passage_id: 'p3',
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

describe('FiqhFastQuote', () => {
  it('shows the answer\'s own number, the madhhab and the book in its header', async () => {
    const view = await renderUi(<FiqhFastQuote branch="hanafi" onOpen={() => undefined} quote={quote()} testID="q" />);

    expect(view.getByRole('header', { name: '[٣] الحنفية · كتاب تجريبي' })).toBeOnTheScreen();
  });

  it('shows the quote byte for byte, inside the guillemets', async () => {
    const view = await renderUi(<FiqhFastQuote branch="hanbali" onOpen={() => undefined} quote={quote()} testID="q" />);

    expect(view.getByText('«نص تجريبي ١ — ليس حكمًا»')).toBeOnTheScreen();
  });

  it('opens the passage from its citation chip', async () => {
    const onOpen = jest.fn();
    const q = quote();
    const view = await renderUi(<FiqhFastQuote branch="hanafi" onOpen={onOpen} quote={q} testID="q" />);

    fireEvent.press(view.getByRole('button', { name: 'فتح المقطع: كتاب تجريبي ٣/١٢٤' }));

    expect(onOpen).toHaveBeenCalledWith(q);
  });

  it('marks the evidence as its focus when the answer gives one', async () => {
    const view = await renderUi(
      <FiqhFastQuote branch="hanafi" onOpen={() => undefined} quote={quote({ focus: { start: 0, end: 2 } })} testID="q" />,
    );

    expect(view.getByTestId('q-focus').props.accessibilityHint).toBe('موضع الدليل');
  });

  it('reads in English', async () => {
    const view = await renderUi(<FiqhFastQuote branch="shafii" onOpen={() => undefined} quote={quote()} testID="q" />, { locale: 'en' });

    expect(view.getByRole('header', { name: '[3] Shafi\'i · كتاب تجريبي' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Open the passage: كتاب تجريبي ٣/١٢٤' })).toBeOnTheScreen();
  });

  it('uses theme tokens, with no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhFastQuote.tsx')).toEqual([]);
  });
});
