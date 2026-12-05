// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { renderUi } from '../../../../jest/render-ui';
import type { FiqhSection } from '../api/fiqh-api';

import { FiqhSectionCard } from './FiqhSectionCard';

// Placeholder text only (ADR 0106).
const QUOTE_ONE = 'نص تجريبي ١ — ليس حكمًا';
const QUOTE_TWO = 'نص تجريبي ٢ — ليس حكمًا';

function section(overrides: Partial<FiqhSection>): FiqhSection {
  return {
    branch: 'hanafi',
    status: 'answered',
    quotes: [],
    nearest: [],
    error: null,
    counts: { dropped: 0, rejected: 0 },
    ...overrides,
  };
}

const QUOTE = (number: number, quote: string) => ({
  number,
  quote,
  passage_id: `p-${number}`,
  citation: `كتاب تجريبي ${number}/1`,
  book: 'كتاب تجريبي',
  author: 'مؤلف تجريبي',
  volume: number,
  page_start: 1,
  page_end: 1,
  url: '',
});

describe('FiqhSectionCard', () => {
  it('titles the branch with its i18n name', async () => {
    const view = await renderUi(<FiqhSectionCard section={section({ status: 'none' })} />);

    expect(view.getByText('الحنفية')).toBeOnTheScreen();
  });

  it('shows every quote of an answered branch, in order', async () => {
    const view = await renderUi(
      <FiqhSectionCard section={section({ quotes: [QUOTE(1, QUOTE_ONE), QUOTE(2, QUOTE_TWO)] })} />,
    );

    expect(view.getByText(QUOTE_ONE)).toBeOnTheScreen();
    expect(view.getByText(QUOTE_TWO)).toBeOnTheScreen();
    expect(view.getByTestId('fiqh-section-hanafi')).toBeOnTheScreen();
  });

  it('shows the honest none line when nothing was found', async () => {
    const view = await renderUi(<FiqhSectionCard section={section({ status: 'none' })} />);

    expect(view.getByText('لم نجد نصًا في هذا الفرع')).toBeOnTheScreen();
  });

  it('shows the nearest places as pointers, never as quotes', async () => {
    const view = await renderUi(
      <FiqhSectionCard section={section({ status: 'nearest', nearest: ['كتاب تجريبي ٢/٨٨', 'كتاب تجريبي ٥/١٥'] })} />,
    );

    expect(
      view.getByText('لم نجد نصًا صريحًا في كتب المذهب. أقرب المواضع: كتاب تجريبي ٢/٨٨، كتاب تجريبي ٥/١٥'),
    ).toBeOnTheScreen();
    expect(view.queryByTestId('fiqh-quote')).toBeNull();
  });

  it('shows the dev note with the error and the counts', async () => {
    const view = await renderUi(
      <FiqhSectionCard
        section={section({ status: 'none', error: 'timeout', counts: { dropped: 2, rejected: 1 } })}
      />,
    );

    expect(view.getByText('خطأ الفرع: timeout')).toBeOnTheScreen();
    expect(view.getByText('مرفوض ١ · مستبعد ٢')).toBeOnTheScreen();
  });
});
