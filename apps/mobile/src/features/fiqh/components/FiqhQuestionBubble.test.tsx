// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { flatStyle, renderUi } from '../../../../jest/render-ui';

import { FiqhQuestionBubble } from './FiqhQuestionBubble';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

const QUESTION = 'نص تجريبي — ليس سؤالًا؟';

describe('FiqhQuestionBubble', () => {
  it('shows the question as text', async () => {
    const view = await renderUi(<FiqhQuestionBubble question={QUESTION} />);

    expect(view.getByText(QUESTION)).toBeOnTheScreen();
  });

  it('is announced as text labelled with the question', async () => {
    const view = await renderUi(<FiqhQuestionBubble question={QUESTION} testID="bubble" />);

    expect(view.getByTestId('bubble')).toHaveProp('accessibilityRole', 'text');
    expect(view.getByLabelText(QUESTION)).toBeOnTheScreen();
  });

  it('keeps the frame corners: 6 at the bottom-left, 20 elsewhere', async () => {
    const view = await renderUi(<FiqhQuestionBubble question={QUESTION} testID="bubble" />);
    const style = flatStyle(view.getByTestId('bubble').props.style);

    expect([style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius]).toEqual([20, 20, 20, 6]);
    expect(style.alignSelf).toBe('flex-end');
    expect(style.maxWidth).toBe('78%');
  });

  it('renders in English as well', async () => {
    const view = await renderUi(<FiqhQuestionBubble question="English placeholder" />, { locale: 'en' });

    expect(view.getByText('English placeholder')).toBeOnTheScreen();
  });

  it('draws in theme tokens, not raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhQuestionBubble.tsx')).toEqual([]);
  });
});
