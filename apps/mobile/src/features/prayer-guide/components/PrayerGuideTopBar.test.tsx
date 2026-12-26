import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { PrayerGuideTopBar } from './PrayerGuideTopBar';

describe('PrayerGuideTopBar', () => {
  it('shows the title as a header and the step count in Arabic digits', async () => {
    await renderUi(<PrayerGuideTopBar current={5} onClose={jest.fn()} total={16} />);

    expect(screen.getByRole('header', { name: 'كيفية الصلاة' })).toBeOnTheScreen();
    expect(screen.getByText('٥ من ١٦')).toBeOnTheScreen();
  });

  it('calls onClose from the close button', async () => {
    const onClose = jest.fn();
    await renderUi(<PrayerGuideTopBar current={1} onClose={onClose} total={10} />);

    await fireEvent.press(screen.getByRole('button', { name: 'إغلاق' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows the count in Latin digits and the English labels in English', async () => {
    await renderUi(<PrayerGuideTopBar current={5} onClose={jest.fn()} total={16} />, { locale: 'en' });

    expect(screen.getByRole('header', { name: 'How to pray' })).toBeOnTheScreen();
    expect(screen.getByText('5 of 16')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Close' })).toBeOnTheScreen();
  });

  it('shows the given title instead of the How-to-pray title', async () => {
    await renderUi(<PrayerGuideTopBar current={1} onClose={jest.fn()} title="FIXTURE title" total={3} />);

    expect(screen.getByRole('header', { name: 'FIXTURE title' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'كيفية الصلاة' })).toBeNull();
  });

  it('shows a back button in place of close when leading is back, and calls onClose from it', async () => {
    const onClose = jest.fn();
    await renderUi(<PrayerGuideTopBar current={1} leading="back" onClose={onClose} total={3} />);

    expect(screen.queryByRole('button', { name: 'إغلاق' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'رجوع' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('labels the back button in English', async () => {
    await renderUi(<PrayerGuideTopBar leading="back" onClose={jest.fn()} progressLabel="FIXTURE 2 of 9" />, { locale: 'en' });

    expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
  });

  it('shows the progress label in place of the step count', async () => {
    await renderUi(<PrayerGuideTopBar current={5} onClose={jest.fn()} progressLabel="FIXTURE 2 of 9" total={16} />);

    expect(screen.getByText('FIXTURE 2 of 9')).toBeOnTheScreen();
    expect(screen.queryByText('٥ من ١٦')).toBeNull();
  });

  it('shows the progress label without a step count', async () => {
    await renderUi(<PrayerGuideTopBar onClose={jest.fn()} progressLabel="FIXTURE only label" />);

    expect(screen.getByText('FIXTURE only label')).toBeOnTheScreen();
  });

  it('draws no progress line when there is no count and no label, or progress is hidden', async () => {
    await renderUi(<PrayerGuideTopBar onClose={jest.fn()} />);
    expect(screen.queryByTestId('prayer-guide-top-bar-progress')).toBeNull();
  });

  it('hides the progress line when showProgress is false, even with a label', async () => {
    await renderUi(<PrayerGuideTopBar onClose={jest.fn()} progressLabel="FIXTURE hidden" showProgress={false} />);
    expect(screen.queryByText('FIXTURE hidden')).toBeNull();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerGuideTopBar.tsx')).toEqual([]);
  });
});
