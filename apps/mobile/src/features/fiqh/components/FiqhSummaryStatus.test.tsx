// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { renderUi } from '../../../../jest/render-ui';

import { FiqhSummaryStatus } from './FiqhSummaryStatus';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

// True when the rendered tree holds a node of this host or component type (a spinner would be one).
function hasNodeOfType(view: { toJSON: () => unknown }, type: string): boolean {
  const walk = (node: unknown): boolean => {
    if (node === null || typeof node !== 'object') {
      return false;
    }
    if (Array.isArray(node)) {
      return node.some(walk);
    }
    const json = node as { type?: unknown; children?: unknown[] };
    return json.type === type || (json.children?.some(walk) ?? false);
  };
  return walk(view.toJSON());
}

describe('FiqhSummaryStatus', () => {
  it('shows the summarising stage as a step and the pending line under it while pending', async () => {
    const view = await renderUi(<FiqhSummaryStatus outcome="pending" stage={null} />);

    expect(view.getByLabelText('أكتب لك خلاصة ما وجدته…')).toHaveProp('accessibilityRole', 'text');
    expect(view.getByText('النصوص أعلاه جاهزة وموثّقة. نُعِدّ ملخصًا آليًا لها ونتحقق منه قبل عرضه.')).toBeOnTheScreen();
  });

  it('draws no spinner while pending (ADR 0110)', async () => {
    const view = await renderUi(<FiqhSummaryStatus outcome="pending" stage={null} />);

    expect(hasNodeOfType(view, 'ActivityIndicator')).toBe(false);
    expect(view.queryByRole('progressbar')).toBeNull();
  });

  it('shows a pulsing step dot in brand colour, the same step as the progress list', async () => {
    const view = await renderUi(<FiqhSummaryStatus outcome="pending" stage={null} testID="status" />);

    expect(view.getByTestId('status-step-dot')).toBeOnTheScreen();
  });

  it('names the judge stage when the last stage is judge', async () => {
    const view = await renderUi(<FiqhSummaryStatus outcome="pending" stage="judge" />);

    expect(view.getByLabelText('أراجع كل جملة من الخلاصة مع نصوصها…')).toHaveProp('accessibilityRole', 'text');
  });

  it('shows the dropped note, as text, when the summary did not pass', async () => {
    const view = await renderUi(<FiqhSummaryStatus outcome="dropped" stage={null} testID="status" />);

    expect(view.getByText('لم يجتز الملخص الآلي التحقق، فلم نعرضه. النصوص أعلاه كما وردت في مصادرها.')).toBeOnTheScreen();
    expect(view.getByTestId('status')).toHaveProp('accessibilityRole', 'text');
    expect(view.queryByRole('progressbar')).toBeNull();
  });

  it('draws nothing for any other outcome', async () => {
    const view = await renderUi(<FiqhSummaryStatus outcome="shown" stage={null} testID="status" />);

    expect(view.queryByTestId('status')).toBeNull();
  });

  it('renders in English', async () => {
    const view = await renderUi(<FiqhSummaryStatus outcome="dropped" stage={null} />, { locale: 'en' });

    expect(view.getByText("The automatic summary didn't pass our checks, so it isn't shown. The passages above are exactly as they appear in their sources.")).toBeOnTheScreen();
  });

  it('draws in theme tokens, not raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhSummaryStatus.tsx')).toEqual([]);
  });
});
