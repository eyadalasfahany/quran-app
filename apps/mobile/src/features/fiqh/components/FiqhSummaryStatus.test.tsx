// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { renderUi } from '../../../../jest/render-ui';

import { FiqhSummaryStatus } from './FiqhSummaryStatus';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

describe('FiqhSummaryStatus', () => {
  it('shows a progress row with the summarising stage and the pending line while pending', async () => {
    const view = await renderUi(<FiqhSummaryStatus outcome="pending" stage={null} />);

    expect(view.getByRole('progressbar', { name: 'نكتب ملخصًا لما وجدناه…' })).toBeOnTheScreen();
    expect(view.getByText('النصوص أدناه جاهزة وموثّقة. نُعِدّ ملخصًا آليًا لها ونتحقق منه قبل عرضه.')).toBeOnTheScreen();
  });

  it('names the judge stage when the last stage is judge', async () => {
    const view = await renderUi(<FiqhSummaryStatus outcome="pending" stage="judge" />);

    expect(view.getByRole('progressbar', { name: 'نراجع كل جملة من الملخص مع نصوصها…' })).toBeOnTheScreen();
  });

  it('shows the dropped note, as text, when the summary did not pass', async () => {
    const view = await renderUi(<FiqhSummaryStatus outcome="dropped" stage={null} testID="status" />);

    expect(view.getByText('لم يجتز الملخص الآلي التحقق، فلم نعرضه. النصوص أدناه كما وردت في مصادرها.')).toBeOnTheScreen();
    expect(view.getByTestId('status')).toHaveProp('accessibilityRole', 'text');
    expect(view.queryByRole('progressbar')).toBeNull();
  });

  it('draws nothing for any other outcome', async () => {
    const view = await renderUi(<FiqhSummaryStatus outcome="shown" stage={null} testID="status" />);

    expect(view.queryByTestId('status')).toBeNull();
  });

  it('renders in English', async () => {
    const view = await renderUi(<FiqhSummaryStatus outcome="dropped" stage={null} />, { locale: 'en' });

    expect(view.getByText("The automatic summary didn't pass our checks, so it isn't shown. The passages below are exactly as they appear in their sources.")).toBeOnTheScreen();
  });

  it('draws in theme tokens, not raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhSummaryStatus.tsx')).toEqual([]);
  });
});
