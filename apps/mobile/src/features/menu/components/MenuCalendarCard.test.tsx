import { fireEvent, screen, within } from '@testing-library/react-native';

import { formatWeekdayDate } from '@/core/i18n/dates';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { MenuCalendarCard } from './MenuCalendarCard';

const handlers = () => ({ onHijriPress: jest.fn(), onMoonPress: jest.fn() });

describe('MenuCalendarCard', () => {
  it('shows the Hijri half with its Amiri date and the Gregorian line, and the moon half', async () => {
    await renderUi(<MenuCalendarCard hijriDate="٥ رجب ١٤٤٨" moonPreview="الاقتران قبل ٥ أيام" {...handlers()} />);

    const hijri = screen.getByTestId('menu-card-hijri');
    expect(within(hijri).getByText('٥ رجب ١٤٤٨')).toBeOnTheScreen();
    expect(within(hijri).getByText(formatWeekdayDate(new Date(), 'ar'))).toBeOnTheScreen();
    expect(within(screen.getByTestId('menu-card-moon')).getByText('رؤية الهلال')).toBeOnTheScreen();
    expect(screen.getByTestId('menu-card-moon-preview')).toHaveTextContent('الاقتران قبل ٥ أيام');
  });

  it('hides the Hijri half without a Hijri date, so the moon half takes the card', async () => {
    await renderUi(<MenuCalendarCard moonPreview="p" {...handlers()} />);

    expect(screen.queryByTestId('menu-card-hijri')).toBeNull();
    expect(screen.getByTestId('menu-card-moon')).toBeOnTheScreen();
  });

  it('opens the Hijri calendar from its half and the moon sighting from its half', async () => {
    const { onHijriPress, onMoonPress } = handlers();
    await renderUi(<MenuCalendarCard hijriDate="٥ رجب ١٤٤٨" moonPreview="p" onHijriPress={onHijriPress} onMoonPress={onMoonPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'التقويم الهجري: ٥ رجب ١٤٤٨' }));
    expect(onHijriPress).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button', { name: 'رؤية الهلال: p' }));
    expect(onMoonPress).toHaveBeenCalledTimes(1);
  });

  it.each(locales)('labels both halves in %s', async (locale) => {
    await renderUi(<MenuCalendarCard hijriDate="5 Rajab 1448" moonPreview="Conjunction 5 days ago" {...handlers()} />, { locale });

    if (locale === 'en') {
      expect(screen.getByRole('button', { name: 'Hijri calendar: 5 Rajab 1448' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Moon sighting: Conjunction 5 days ago' })).toBeOnTheScreen();
    } else {
      expect(screen.getByRole('button', { name: 'التقويم الهجري: 5 Rajab 1448' })).toBeOnTheScreen();
    }
  });

  it('draws the frame: the rose wash, today’s moon by the date, the moon row’s tile and the calendar pill', async () => {
    const onHijriPress = jest.fn();
    await renderUi(<MenuCalendarCard hijriDate="٥ رجب ١٤٤٨" moonPreview="p" onHijriPress={onHijriPress} onMoonPress={jest.fn()} />);

    expect(screen.getByTestId('menu-card-hijri-moon', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByTestId('moon-phase-disc', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByTestId('menu-card-moon-tile', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByTestId('menu-card-calendar-pill')).toHaveTextContent('التقويم');
    await fireEvent.press(screen.getByTestId('menu-card-calendar-pill'));
    expect(onHijriPress).toHaveBeenCalledTimes(1);
  });

  it('leaves the moon art and the calendar pill out without a Hijri date', async () => {
    await renderUi(<MenuCalendarCard moonPreview="p" {...handlers()} />);

    expect(screen.queryByTestId('menu-card-hijri-moon', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByTestId('menu-card-calendar-pill')).toBeNull();
    expect(screen.getByTestId('menu-card-moon-tile', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/menu/components/MenuCalendarCard.tsx')).toEqual([]);
  });
});
