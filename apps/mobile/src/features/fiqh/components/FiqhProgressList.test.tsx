// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { renderUi } from '../../../../jest/render-ui';
import type { FiqhProgressEvent } from '../api/fiqh-api';

import { FiqhProgressList } from './FiqhProgressList';

const EVENTS: FiqhProgressEvent[] = [
  { stage: 'retrieve', branch: 'hanafi', at_ms: 10 },
  { stage: 'rank', branch: 'hanafi', at_ms: 20 },
  { stage: 'retrieve', branch: 'fatwas', at_ms: 30 },
];

describe('FiqhProgressList', () => {
  it('shows the stages in order with the fixed wording, the books from the branch', async () => {
    const view = await renderUi(<FiqhProgressList events={EVENTS} />);

    expect(view.getByText('نبحث في كتب الحنفية…')).toBeOnTheScreen();
    expect(view.getByText('نرتّب المقاطع الأقرب إلى السؤال في كتب الحنفية…')).toBeOnTheScreen();
    expect(view.getByText('نبحث في الفتاوى…')).toBeOnTheScreen();
  });

  it('marks only the last stage as current', async () => {
    const view = await renderUi(<FiqhProgressList events={EVENTS} />);

    expect(view.getByTestId('fiqh-progress-step-2')).toBeOnTheScreen();
    expect(view.getByTestId('fiqh-progress-step-0')).toBeOnTheScreen();
  });

  it('shows the progress note under the stages', async () => {
    const view = await renderUi(<FiqhProgressList events={EVENTS} />);

    expect(view.getByText(/الخطوة الجارية تتحرك/)).toBeOnTheScreen();
  });

  it('shows a spinner, not steps, while the run is queued', async () => {
    const view = await renderUi(<FiqhProgressList events={[]} />);

    expect(view.getByLabelText('جارٍ البحث…')).toHaveProp('accessibilityRole', 'progressbar');
    expect(view.queryByTestId('fiqh-progress-step-0')).toBeNull();
  });

  it('shows a judge stage without a book name', async () => {
    const view = await renderUi(<FiqhProgressList events={[{ stage: 'judge', branch: null, at_ms: 1 }]} />, { locale: 'en' });

    expect(view.getByText('Checking each sentence of the summary against its passages…')).toBeOnTheScreen();
  });
});
