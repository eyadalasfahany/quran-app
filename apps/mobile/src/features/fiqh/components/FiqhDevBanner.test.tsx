// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { locales, renderUi } from '../../../../jest/render-ui';

import { FiqhDevBanner } from './FiqhDevBanner';

describe('FiqhDevBanner', () => {
  it.each(locales)('shows the development label in %s', async (locale) => {
    const view = await renderUi(<FiqhDevBanner />, { locale });

    expect(view.getByText(locale === 'ar' ? 'نسخة تجريبية للمطوّر' : 'Development preview')).toBeOnTheScreen();
  });

  it('is a labelled text, not a control', async () => {
    const view = await renderUi(<FiqhDevBanner />);

    expect(view.getByLabelText('نسخة تجريبية للمطوّر')).toHaveProp('accessibilityRole', 'text');
  });
});
