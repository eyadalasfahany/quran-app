// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import type { FiqhErrorKind } from '../hooks/useFiqhQuestion';

import { FiqhErrorState } from './FiqhErrorState';

describe('FiqhErrorState', () => {
  it.each<[FiqhErrorKind, string]>([
    ['offline', 'سؤالك ما زال مكتوبًا هنا. أعد المحاولة عند عودة الاتصال.'],
    ['busy', 'الخدمة مشغولة بأسئلة أخرى. حاول بعد دقيقة.'],
    ['unavailable', 'الخدمة غير متاحة الآن. حاول لاحقًا.'],
    ['disabled', 'الخدمة غير متاحة الآن. حاول لاحقًا.'],
    ['failed', 'تعذّر إكمال البحث. حاول مرة أخرى.'],
    ['timeout', 'تعذّر إكمال البحث. حاول مرة أخرى.'],
  ])('shows the copy for %s', async (kind, body) => {
    const view = await renderUi(<FiqhErrorState kind={kind} onRetry={jest.fn()} />);

    expect(view.getByText(body)).toBeOnTheScreen();
  });

  it('shows the offline title only when offline', async () => {
    const offline = await renderUi(<FiqhErrorState kind="offline" onRetry={jest.fn()} />);
    expect(offline.getByText('أنت غير متصل بالإنترنت')).toBeOnTheScreen();

    const busy = await renderUi(<FiqhErrorState kind="busy" onRetry={jest.fn()} />);
    expect(busy.queryByText('أنت غير متصل بالإنترنت')).toBeNull();
  });

  it('is an alert with a polite live region', async () => {
    const view = await renderUi(<FiqhErrorState kind="failed" onRetry={jest.fn()} />);

    expect(view.getByTestId('fiqh-error')).toHaveProp('accessibilityRole', 'alert');
    expect(view.getByTestId('fiqh-error')).toHaveProp('accessibilityLiveRegion', 'polite');
  });

  it('retries on press', async () => {
    const onRetry = jest.fn();
    const view = await renderUi(<FiqhErrorState kind="offline" onRetry={onRetry} />);

    fireEvent.press(view.getByRole('button', { name: 'أعد المحاولة' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('offers no retry for an invalid question (the user edits it instead)', async () => {
    const view = await renderUi(<FiqhErrorState kind="invalid" onRetry={jest.fn()} />);

    expect(view.queryByRole('button', { name: 'أعد المحاولة' })).toBeNull();
    expect(view.getByText('اكتب سؤالًا من ٣ إلى ٥٠٠ حرف.')).toBeOnTheScreen();
  });
});
