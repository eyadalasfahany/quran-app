// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { renderUi } from '../../../../jest/render-ui';

import { FiqhQuoteItem } from './FiqhQuoteItem';

// Placeholder text only (ADR 0106): never a real passage.
const QUOTE = 'نص تجريبي — ليس حكمًا';
const CITATION = 'كتاب تجريبي ٣/١٢٤';
const LONG = 'نص تجريبي طويل — ليس حكمًا. '.repeat(40);

describe('FiqhQuoteItem', () => {
  it('shows the quote byte-for-byte as received', async () => {
    const view = await renderUi(<FiqhQuoteItem citation={CITATION} number={1} quote={QUOTE} />);

    expect(view.getByText(QUOTE)).toBeOnTheScreen();
    expect(view.getByText(QUOTE).props.children).toBe(QUOTE);
  });

  it('does not truncate a long quote', async () => {
    const view = await renderUi(<FiqhQuoteItem citation={CITATION} number={2} quote={LONG} />);
    const text = view.getByText(LONG);

    expect(text.props.children).toBe(LONG);
    expect(text.props.numberOfLines).toBeUndefined();
    expect(text.props.ellipsizeMode).toBeUndefined();
  });

  it('shows the citation and the number in Arabic digits', async () => {
    const view = await renderUi(<FiqhQuoteItem citation={CITATION} number={5} quote={QUOTE} />);

    expect(view.getByText(CITATION)).toBeOnTheScreen();
    expect(view.getByText('٥', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('shows Western digits in English', async () => {
    const view = await renderUi(<FiqhQuoteItem citation={CITATION} number={5} quote={QUOTE} />, { locale: 'en' });

    expect(view.getByText('5', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('has one accessible label with the number, the quote and the citation', async () => {
    const view = await renderUi(<FiqhQuoteItem citation={CITATION} number={1} quote={QUOTE} />);

    expect(view.getByLabelText(`١. ${QUOTE}. ${CITATION}`)).toHaveProp('accessibilityRole', 'text');
  });
});
