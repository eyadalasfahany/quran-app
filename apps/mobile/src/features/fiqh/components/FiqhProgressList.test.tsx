// Production fiqh tab (ADR 0107), frame FiqhProgress in screens/frames/fiqh.
import { renderUi } from '../../../../jest/render-ui';
import type { FiqhProgressEvent } from '../api/fiqh-api';

import { FiqhProgressList } from './FiqhProgressList';

const EVENTS: FiqhProgressEvent[] = [
  { stage: 'retrieve', branch: 'hanafi', at_ms: 10 },
  { stage: 'rank', branch: 'hanafi', at_ms: 20 },
  { stage: 'retrieve', branch: 'fatwas', at_ms: 30 },
];

describe('FiqhProgressList', () => {
  it('shows only the current stage, with the books from its branch', async () => {
    const view = await renderUi(<FiqhProgressList events={EVENTS} />);

    expect(view.getByText('نبحث في الفتاوى…')).toBeOnTheScreen();
    expect(view.queryByText('نبحث في كتب الحنفية…')).toBeNull();
    expect(view.queryByText('نرتّب المقاطع الأقرب إلى السؤال في كتب الحنفية…')).toBeNull();
  });

  it('replaces the step when a new stage arrives', async () => {
    const view = await renderUi(<FiqhProgressList events={EVENTS.slice(0, 1)} />);
    expect(view.getByText('نبحث في كتب الحنفية…')).toBeOnTheScreen();

    await view.rerender(<FiqhProgressList events={EVENTS.slice(0, 2)} />);
    expect(view.getByText('نرتّب المقاطع الأقرب إلى السؤال في كتب الحنفية…')).toBeOnTheScreen();
    expect(view.queryByText('نبحث في كتب الحنفية…')).toBeNull();
  });

  it('shows the app’s own first step, not a spinner, before any stage arrives', async () => {
    const view = await renderUi(<FiqhProgressList events={[]} />);

    expect(view.getByText('نبحث في كتب الفقه والفتاوى…')).toBeOnTheScreen();
    expect(view.queryByRole('progressbar')).toBeNull();
  });

  it('shows the first step in English', async () => {
    const view = await renderUi(<FiqhProgressList events={[]} />, { locale: 'en' });

    expect(view.getByText('Searching the fiqh books and fatwas…')).toBeOnTheScreen();
  });

  it('announces step changes politely, with no note under the step (developer, 6 Dec 2026)', async () => {
    const view = await renderUi(<FiqhProgressList events={EVENTS} />);

    expect(view.getByTestId('fiqh-progress')).toHaveProp('accessibilityLiveRegion', 'polite');
    expect(view.queryByText(/الخطوة الجارية تتحرك/)).toBeNull();
  });

  it('shows a judge stage without a book name', async () => {
    const view = await renderUi(<FiqhProgressList events={[{ stage: 'judge', branch: null, at_ms: 1 }]} />, { locale: 'en' });

    expect(view.getByText('Checking each sentence of the summary against its passages…')).toBeOnTheScreen();
  });
});
