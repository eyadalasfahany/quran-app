// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { renderUi } from '../../../../jest/render-ui';

import { FiqhDevNote } from './FiqhDevNote';

describe('FiqhDevNote', () => {
  it('shows each line', async () => {
    const view = await renderUi(<FiqhDevNote lines={['مرفوض ١ · مستبعد ٢', '٣ ث · طلبات الواجهة: ٤']} />);

    expect(view.getByText('مرفوض ١ · مستبعد ٢')).toBeOnTheScreen();
    expect(view.getByText('٣ ث · طلبات الواجهة: ٤')).toBeOnTheScreen();
  });

  it('renders nothing without lines', async () => {
    const view = await renderUi(<FiqhDevNote lines={[]} />);

    expect(view.queryByTestId('fiqh-dev-note')).toBeNull();
  });

  it('is announced as text', async () => {
    const view = await renderUi(<FiqhDevNote lines={['x']} />);

    expect(view.getByTestId('fiqh-dev-note')).toHaveProp('accessibilityRole', 'text');
  });
});
