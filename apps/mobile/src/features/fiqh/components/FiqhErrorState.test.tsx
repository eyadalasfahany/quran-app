import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import type { FiqhErrorKind } from '../hooks/useFiqhQuestion';

import { FiqhErrorState } from './FiqhErrorState';

describe('FiqhErrorState', () => {
  it.each<[FiqhErrorKind, string]>([
    ['offline', 'سؤالك ما زال مكتوبًا هنا. أعد المحاولة عند عودة الاتصال.'],
    ['busy', 'الخدمة مشغولة بأسئلة أخرى. حاول بعد دقيقة.'],
    ['deviceLimit', 'وصلت إلى الحد اليومي للأسئلة على هذا الجهاز. يمكنك المحاولة غدًا.'],
    ['spendCap', 'بلغ الحد اليومي لاستخدام المساعد. يمكنك المحاولة غدًا.'],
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

  it('retries on press for offline and other retriable errors', async () => {
    const onRetry = jest.fn();
    const view = await renderUi(<FiqhErrorState kind="offline" onRetry={onRetry} />);

    fireEvent.press(view.getByRole('button', { name: 'أعد المحاولة' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it.each<FiqhErrorKind>(['invalid', 'deviceLimit', 'spendCap'])(
    'offers no retry for %s',
    async (kind) => {
      const view = await renderUi(<FiqhErrorState kind={kind} onRetry={jest.fn()} />);

      expect(view.queryByRole('button', { name: 'أعد المحاولة' })).toBeNull();
    },
  );

  it('shows retry for offline, busy, unavailable, disabled, failed and timeout', async () => {
    const retryKinds: FiqhErrorKind[] = ['offline', 'busy', 'unavailable', 'disabled', 'failed', 'timeout'];

    for (const kind of retryKinds) {
      const view = await renderUi(<FiqhErrorState kind={kind} onRetry={jest.fn()} />);
      expect(view.queryByRole('button', { name: 'أعد المحاولة' })).toBeOnTheScreen();
    }
  });

  it('renders RTL and LTR', async () => {
    const arView = await renderUi(<FiqhErrorState kind="offline" onRetry={jest.fn()} />, { locale: 'ar' });
    expect(arView.getByTestId('fiqh-error')).toBeOnTheScreen();

    const enView = await renderUi(<FiqhErrorState kind="offline" onRetry={jest.fn()} />, { locale: 'en' });
    expect(enView.getByTestId('fiqh-error')).toBeOnTheScreen();
  });
});
