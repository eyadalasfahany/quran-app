// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { renderUi } from '../../../../jest/render-ui';

import { FiqhQuestionEcho } from './FiqhQuestionEcho';

// Placeholder text only (ADR 0106).
const QUESTION = 'نص تجريبي — ليس سؤالًا';

describe('FiqhQuestionEcho', () => {
  it('shows the question exactly as sent, untruncated', async () => {
    const view = await renderUi(<FiqhQuestionEcho label="سؤالك" question={QUESTION} />);

    expect(view.getByText(QUESTION).props.children).toBe(QUESTION);
    expect(view.getByText('سؤالك')).toBeOnTheScreen();
  });

  it('is announced with its label and question', async () => {
    const view = await renderUi(<FiqhQuestionEcho label="سؤالك" question={QUESTION} />);

    expect(view.getByLabelText(`سؤالك: ${QUESTION}`)).toHaveProp('accessibilityRole', 'text');
  });
});
