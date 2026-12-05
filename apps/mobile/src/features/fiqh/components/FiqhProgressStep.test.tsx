// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { flatStyle, renderUi } from '../../../../jest/render-ui';

import { FiqhProgressStep } from './FiqhProgressStep';

describe('FiqhProgressStep', () => {
  it('shows the stage wording', async () => {
    const view = await renderUi(<FiqhProgressStep current={false} text="نبحث في كتب الحنفية…" />);

    expect(view.getByText('نبحث في كتب الحنفية…')).toBeOnTheScreen();
  });

  it('marks a finished stage and the current stage differently', async () => {
    const view = await renderUi(
      <>
        <FiqhProgressStep current={false} testID="done-step" text="a" />
        <FiqhProgressStep current testID="now-step" text="b" />
      </>,
    );

    expect(flatStyle(view.getByTestId('now-step-dot').props.style).backgroundColor).not.toBe(
      flatStyle(view.getByTestId('done-step-dot').props.style).backgroundColor,
    );
  });

  it('is announced as text', async () => {
    const view = await renderUi(<FiqhProgressStep current text="x" testID="step" />);

    expect(view.getByTestId('step')).toHaveProp('accessibilityRole', 'text');
  });
});
