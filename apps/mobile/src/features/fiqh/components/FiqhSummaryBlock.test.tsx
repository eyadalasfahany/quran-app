// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { renderUi } from '../../../../jest/render-ui';
import type { FiqhSummary } from '../api/fiqh-api';

import { FiqhSummaryBlock } from './FiqhSummaryBlock';

// Placeholder text only (ADR 0106).
const SUMMARY: FiqhSummary = {
  sentences: [
    { text: 'جملة تجريبية ليست حكمًا', cites: [1, 5] },
    { text: 'جملة تجريبية ثانية', cites: [2] },
  ],
};

describe('FiqhSummaryBlock', () => {
  it('renders nothing when the summary is null', async () => {
    const view = await renderUi(<FiqhSummaryBlock summary={null} />);

    expect(view.queryByTestId('fiqh-summary')).toBeNull();
    expect(view.queryByText('ملخص آلي لما وجدناه')).toBeNull();
  });

  it('shows the machine-summary label', async () => {
    const view = await renderUi(<FiqhSummaryBlock summary={SUMMARY} />);

    expect(view.getByText('ملخص آلي لما وجدناه')).toBeOnTheScreen();
  });

  it('shows each sentence followed by its cites in Arabic digits', async () => {
    const view = await renderUi(<FiqhSummaryBlock summary={SUMMARY} />);

    expect(view.getByText(/جملة تجريبية ليست حكمًا/)).toBeOnTheScreen();
    expect(view.getByText('[١] [٥]')).toBeOnTheScreen();
    expect(view.getByText('[٢]')).toBeOnTheScreen();
  });

  it('shows Western digits in English', async () => {
    const view = await renderUi(<FiqhSummaryBlock summary={SUMMARY} />, { locale: 'en' });

    expect(view.getByText('[1] [5]')).toBeOnTheScreen();
  });
});
