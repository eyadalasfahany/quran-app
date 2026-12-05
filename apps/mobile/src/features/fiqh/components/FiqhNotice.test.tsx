// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { renderUi } from '../../../../jest/render-ui';
import ar from '../../../core/i18n/locales/ar.json';

import { FiqhNotice } from './FiqhNotice';

// The approved wording, copied from spikes/fiqh-rag/core/notice.py (the developer's text, not generated).
const FIQH_NOTICE_APPROVED =
  'تنبيه: هذه ليست فتوى. نحن نبحث في كتب الفقه المعتمدة ونعرض نصوصها كما هي لنساعدك على الوصول إلى أقوال العلماء. ' +
  'لمعرفة الحكم في حالتك أنت، اسأل دار الإفتاء في بلدك أو أهل العلم الموثوقين.';

describe('FiqhNotice', () => {
  it('shows the approved wording exactly, in Arabic', async () => {
    const view = await renderUi(<FiqhNotice />);

    expect(view.getByText(FIQH_NOTICE_APPROVED)).toBeOnTheScreen();
    expect(ar.fiqh.notice).toBe(FIQH_NOTICE_APPROVED);
  });

  it('is announced as text', async () => {
    const view = await renderUi(<FiqhNotice />);

    expect(view.getByTestId('fiqh-notice')).toHaveProp('accessibilityRole', 'text');
  });
});
