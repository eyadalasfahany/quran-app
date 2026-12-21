import { readFileSync } from 'fs';
import { join } from 'path';

import { act, fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { MushafOfferDownloading } from './MushafOfferDownloading';

// Placeholder text and progress only.
const base = {
  body: 'نص تجريبي للتنزيل',
  packName: 'اسم تجريبي',
  progress: 0.4,
  statusLabel: 'حالة تجريبية',
  stopLabel: 'إيقاف تجريبي',
  onStop: jest.fn(),
  subtitle: 'عنوان فرعي تجريبي',
  title: 'عنوان التنزيل التجريبي',
};

beforeEach(() => jest.clearAllMocks());

function downloading(overrides: Partial<React.ComponentProps<typeof MushafOfferDownloading>> = {}) {
  return <MushafOfferDownloading {...base} {...overrides} />;
}

describe('MushafOfferDownloading', () => {
  it('renders the pack name, the status and the title', async () => {
    await renderUi(downloading());
    expect(screen.getByText('عنوان التنزيل التجريبي')).toBeTruthy();
    expect(screen.getByText('اسم تجريبي')).toBeTruthy();
    expect(screen.getByText('حالة تجريبية')).toBeTruthy();
  }, 15000);

  it('reports progress as a progressbar with 0 to 100 and the current value', async () => {
    await renderUi(downloading({ progress: 0.4 }));
    const bar = screen.getByRole('progressbar');
    expect(bar.props.accessibilityValue).toEqual({ max: 100, min: 0, now: 40 });
  });

  it('clamps progress to the range', async () => {
    await renderUi(downloading({ progress: 1.7 }));
    expect(screen.getByRole('progressbar').props.accessibilityValue.now).toBe(100);
  });

  it('stop calls onStop from the labelled button', async () => {
    await renderUi(downloading());
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'إيقاف تجريبي' }));
    });
    expect(base.onStop).toHaveBeenCalledTimes(1);
  });

  it('shows the Wi-Fi line and the data button only when they are passed', async () => {
    await renderUi(downloading());
    expect(screen.queryByText('انتظار واي فاي تجريبي')).toBeNull();
    expect(screen.queryByRole('button', { name: 'تنزيل بالبيانات تجريبي' })).toBeNull();
  });

  it('shows the Wi-Fi line and the data button when passed', async () => {
    const onDownloadWithData = jest.fn();
    await renderUi(
      downloading({
        downloadWithDataLabel: 'تنزيل بالبيانات تجريبي',
        onDownloadWithData,
        waitingWifiLabel: 'انتظار واي فاي تجريبي',
      }),
    );
    expect(screen.getByText('انتظار واي فاي تجريبي')).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'تنزيل بالبيانات تجريبي' }));
    });
    expect(onDownloadWithData).toHaveBeenCalledTimes(1);
  });

  it('renders in English', async () => {
    await renderUi(downloading({ stopLabel: 'FIXTURE stop' }), { locale: 'en' });
    expect(screen.getByRole('button', { name: 'FIXTURE stop' })).toBeTruthy();
  });

  it('takes its colours from tokens, not raw hex', () => {
    const source = readFileSync(join(__dirname, 'MushafOfferDownloading.tsx'), 'utf8');
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
