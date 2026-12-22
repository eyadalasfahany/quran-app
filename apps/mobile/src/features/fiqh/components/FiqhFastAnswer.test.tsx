// The answer of a fast question (frame FiqhFastAnswer, ADR 0114). Placeholder text only (ADR 0106).
import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';
import type { FiqhAnswer, FiqhQuote, FiqhSummary } from '../api/fiqh-api';

import { FiqhFastAnswer } from './FiqhFastAnswer';

function quote(number: number, passageId: string): FiqhQuote {
  return {
    number,
    quote: `نص تجريبي ${number} — ليس حكمًا`,
    passage_id: passageId,
    citation: `كتاب تجريبي ${number}`,
    book: `كتاب تجريبي ${number}`,
    author: 'مؤلف تجريبي',
    volume: null,
    page_start: null,
    page_end: null,
    url: '',
    focus: null,
    links: [],
  };
}

// Only the fields the fast answer reads are filled; the rest of the run's answer is not needed here.
function answer(sections: { branch: 'hanafi' | 'hanbali' | 'fatwas' | 'maliki' | 'shafii'; status: 'answered' | 'none'; quotes: FiqhQuote[] }[]): FiqhAnswer {
  return {
    question: 'سؤال تجريبي؟',
    summary: null,
    summary_dropped: false,
    summary_pending: false,
    pending_sections: [],
    focus_pending: false,
    sections: sections.map((section) => ({ ...section, nearest: [], nearest_passages: [], error: null, counts: { dropped: 0, rejected: 0 } })),
    narrowed_to: null,
    mode: 'fast',
    filtered: false,
    offers: [],
    elapsed_seconds: 1,
    api_requests: 4,
  } as unknown as FiqhAnswer;
}

const SUMMARY: FiqhSummary = {
  sentences: [
    { text: 'جملة تجريبية منسوبة إلى مصدرها — ليست حكمًا.', cites: [3] },
    { text: 'جملة ثانية — ليست حكمًا.', cites: [7] },
  ],
};

const TWO = answer([
  { branch: 'hanafi', status: 'answered', quotes: [quote(3, 'p3')] },
  { branch: 'hanbali', status: 'answered', quotes: [quote(7, 'p7')] },
]);

describe('FiqhFastAnswer', () => {
  it('counts the passages with evidence, in Arabic words for two', async () => {
    const view = await renderUi(<FiqhFastAnswer answer={TWO} onCitationOpen={() => undefined} onShowDetailed={() => undefined} summary={null} />);

    expect(view.getByText('أقرب النصوص من كل المصادر · نصّان فيهما دليل')).toBeOnTheScreen();
  });

  it('uses the singular and the plural forms of the count', async () => {
    const one = await renderUi(
      <FiqhFastAnswer answer={answer([{ branch: 'hanafi', status: 'answered', quotes: [quote(1, 'p1')] }])} onCitationOpen={() => undefined} onShowDetailed={() => undefined} summary={null} />,
    );
    expect(one.getByText('أقرب النصوص من كل المصادر · نص واحد فيه دليل')).toBeOnTheScreen();

    const five = await renderUi(
      <FiqhFastAnswer
        answer={answer([{ branch: 'hanafi', status: 'answered', quotes: [1, 2, 3, 4, 5].map((n) => quote(n, `p${n}`)) }])}
        onCitationOpen={() => undefined}
        onShowDetailed={() => undefined}
        summary={null}
      />,
    );
    expect(five.getByText('أقرب النصوص من كل المصادر · ٥ نصوص فيها دليل')).toBeOnTheScreen();
  });

  it('says so when no passage has evidence', async () => {
    const view = await renderUi(
      <FiqhFastAnswer answer={answer([{ branch: 'hanafi', status: 'none', quotes: [] }])} onCitationOpen={() => undefined} onShowDetailed={() => undefined} summary={null} />,
    );

    expect(view.getByText('أقرب النصوص من كل المصادر · لم نجد نصًا فيه دليل')).toBeOnTheScreen();
  });

  it('lists the passages in the answer\'s own numbers, without renumbering them', async () => {
    const view = await renderUi(<FiqhFastAnswer answer={TWO} onCitationOpen={() => undefined} onShowDetailed={() => undefined} summary={null} />);

    expect(view.getByRole('header', { name: '[٣] الحنفية · كتاب تجريبي 3' })).toBeOnTheScreen();
    expect(view.getByRole('header', { name: '[٧] الحنابلة · كتاب تجريبي 7' })).toBeOnTheScreen();
  });

  it('shows the summary when it is given, and opens a passage from its cite number', async () => {
    const onCitationOpen = jest.fn();
    const view = await renderUi(<FiqhFastAnswer answer={TWO} onCitationOpen={onCitationOpen} onShowDetailed={() => undefined} summary={SUMMARY} />);

    expect(view.getByText('ملخص آلي')).toBeOnTheScreen();
    fireEvent.press(view.getByTestId('fiqh-fast-answer-summary-cite-7'));
    expect(onCitationOpen).toHaveBeenCalledWith(expect.objectContaining({ number: 7 }));
  });

  it('hides the summary when it is not given', async () => {
    const view = await renderUi(<FiqhFastAnswer answer={TWO} onCitationOpen={() => undefined} onShowDetailed={() => undefined} summary={null} />);

    expect(view.queryByText('ملخص آلي')).toBeNull();
  });

  it('shows the fixed line that says these are the nearest passages', async () => {
    const view = await renderUi(<FiqhFastAnswer answer={TWO} onCitationOpen={() => undefined} onShowDetailed={() => undefined} summary={null} />);

    expect(view.getByText('هذه أقرب النصوص إلى سؤالك، وليست عرضًا لأقوال المذاهب كلها.')).toBeOnTheScreen();
  });

  it('asks for the detailed answer from its button', async () => {
    const onShowDetailed = jest.fn();
    const view = await renderUi(<FiqhFastAnswer answer={TWO} onCitationOpen={() => undefined} onShowDetailed={onShowDetailed} summary={null} />);

    fireEvent.press(view.getByRole('button', { name: 'عرض الإجابة المفصّلة' }));

    expect(onShowDetailed).toHaveBeenCalledTimes(1);
  });

  it('reads in English', async () => {
    const view = await renderUi(<FiqhFastAnswer answer={TWO} onCitationOpen={() => undefined} onShowDetailed={() => undefined} summary={null} />, {
      locale: 'en',
    });

    expect(view.getByText('The nearest passages from all sources · 2 passages with evidence')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Show the detailed answer' })).toBeOnTheScreen();
  });

  it('uses theme tokens, with no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhFastAnswer.tsx')).toEqual([]);
  });
});
