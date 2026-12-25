import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { PrayerGuideNav } from './PrayerGuideNav';

const handlers = () => ({ onPrevious: jest.fn(), onNext: jest.fn() });

describe('PrayerGuideNav', () => {
  it('shows the next label and fires onNext from the pill', async () => {
    const { onPrevious, onNext } = handlers();
    await renderUi(<PrayerGuideNav action="next" canPrevious onNext={onNext} onPrevious={onPrevious} />);

    await fireEvent.press(screen.getByRole('button', { name: 'الخطوة التالية' }));
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onPrevious).not.toHaveBeenCalled();
  });

  it('labels the last wudu step «إلى الصلاة»', async () => {
    const { onPrevious, onNext } = handlers();
    await renderUi(<PrayerGuideNav action="toSalah" canPrevious onNext={onNext} onPrevious={onPrevious} />);

    expect(screen.getByRole('button', { name: 'إلى الصلاة' })).toBeOnTheScreen();
  });

  it('labels the last salah step «تم»', async () => {
    const { onPrevious, onNext } = handlers();
    await renderUi(<PrayerGuideNav action="finish" canPrevious onNext={onNext} onPrevious={onPrevious} />);

    expect(screen.getByRole('button', { name: 'تم' })).toBeOnTheScreen();
  });

  it('disables the previous control when it cannot go back', async () => {
    const { onPrevious, onNext } = handlers();
    await renderUi(<PrayerGuideNav action="next" canPrevious={false} onNext={onNext} onPrevious={onPrevious} />);

    const previous = screen.getByRole('button', { name: 'الخطوة السابقة' });
    expect(previous.props.accessibilityState?.disabled).toBe(true);
  });

  it('fires onPrevious from the round control', async () => {
    const { onPrevious, onNext } = handlers();
    await renderUi(<PrayerGuideNav action="next" canPrevious onNext={onNext} onPrevious={onPrevious} />);

    await fireEvent.press(screen.getByRole('button', { name: 'الخطوة السابقة' }));
    expect(onPrevious).toHaveBeenCalledTimes(1);
  });

  it('labels in English', async () => {
    const { onPrevious, onNext } = handlers();
    await renderUi(<PrayerGuideNav action="finish" canPrevious onNext={onNext} onPrevious={onPrevious} />, { locale: 'en' });

    expect(screen.getByRole('button', { name: 'Previous step' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Done' })).toBeOnTheScreen();
  });

  it('shows the given label instead of the action\'s (النوافل)', async () => {
    const onNext = jest.fn();
    await renderUi(
      <PrayerGuideNav action="next" canPrevious={false} nextLabel="صلاة الحاجة" onNext={onNext} onPrevious={jest.fn()} />,
    );

    expect(screen.queryByText('الخطوة التالية')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'صلاة الحاجة' }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerGuideNav.tsx')).toEqual([]);
  });
});
