// Production fiqh tab (ADR 0109), frame FiqhOutOfScope in screens/frames/fiqh.
import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { FiqhOutOfScopeReply } from './FiqhOutOfScopeReply';

const REPLY = 'رد تجريبي — ليس حكمًا';

describe('FiqhOutOfScopeReply', () => {
  it('shows the reply under the «رد آلي» label, as one accessible element', async () => {
    const view = await renderUi(<FiqhOutOfScopeReply reply={REPLY} />);

    expect(view.getByText('رد آلي')).toBeOnTheScreen();
    expect(view.getByText(REPLY)).toBeOnTheScreen();
    expect(view.getByLabelText(`رد آلي: ${REPLY}`)).toBeOnTheScreen();
  });

  it('shows the fixed line when the service sent no reply', async () => {
    const view = await renderUi(<FiqhOutOfScopeReply reply={null} />);

    expect(view.getByText('هذا القسم يجيب عن الأسئلة الفقهية من كتب الفقه والفتاوى فقط. اسأل سؤالًا فقهيًا.')).toBeOnTheScreen();
  });

  it('renders in English', async () => {
    const view = await renderUi(<FiqhOutOfScopeReply reply={null} />, { locale: 'en' });

    expect(view.getByText('Automated reply')).toBeOnTheScreen();
    expect(view.getByText('This tab answers fiqh questions from the fiqh books and fatwas only. Ask a fiqh question.')).toBeOnTheScreen();
  });

  it('draws in theme tokens, not raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhOutOfScopeReply.tsx')).toEqual([]);
  });
});
