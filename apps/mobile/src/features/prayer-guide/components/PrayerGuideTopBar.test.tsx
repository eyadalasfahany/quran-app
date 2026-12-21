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

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerGuideTopBar.tsx')).toEqual([]);
  });
});
