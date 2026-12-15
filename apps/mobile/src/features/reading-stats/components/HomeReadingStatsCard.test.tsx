import { fireEvent } from '@testing-library/react-native';

import { featureComponentLiterals } from '../../../../jest/ui-source';
import { renderUi } from '../../../../jest/render-ui';
import type { WeekDay } from '../data/types';

import { HomeReadingStatsCard } from './HomeReadingStatsCard';

const week: WeekDay[] = Array.from({ length: 7 }, (_, index) => ({
  date: `2026-12-${19 + index}`,
  weekday: (6 + index) % 7,
  pages: index < 3 ? 5 : 0,
  state: index < 3 ? 'met' : 'future',
  isToday: index === 2,
  fraction: index < 3 ? 1 : 0,
}));

const LABEL = 'قراءتك: ٩ أيام متتالية، اليوم ٣ من ٥ صفحات، هذا الأسبوع ٢١ صفحة. كل الإحصائيات';

function renderCard(onOpen = jest.fn(), onLog = jest.fn()) {
  return renderUi(
    <HomeReadingStatsCard
      onLog={onLog}
      onOpen={onOpen}
      streak={9}
      target={5}
      todayPages={3}
      weekDays={week}
      weekPages={21}
    />,
  );
}

describe('HomeReadingStatsCard', () => {
  it('shows the header, the all-stats link and the summary card in Arabic', async () => {
    const view = await renderCard();

    expect(view.getByRole('header', { name: 'قراءتك' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'كل الإحصائيات' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: LABEL })).toBeOnTheScreen();
  });

  it('shows the figures inside the card', async () => {
    const view = await renderCard();

    expect(view.getByText('صفحات اليوم', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByText('صفحة هذا الأسبوع', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByText('٢١', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('opens the stats page from the card and from the link', async () => {
    const onOpen = jest.fn();
    const view = await renderCard(onOpen);

    await fireEvent.press(view.getByRole('button', { name: LABEL }));
    await fireEvent.press(view.getByRole('button', { name: 'كل الإحصائيات' }));

    expect(onOpen).toHaveBeenCalledTimes(2);
  });

  it('opens the reading log from its button, and not the stats page', async () => {
    const onOpen = jest.fn();
    const onLog = jest.fn();
    const view = await renderCard(onOpen, onLog);

    await fireEvent.press(view.getByRole('button', { name: 'سجّل قراءتك' }));

    expect(onLog).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('keeps the stats area and the log button apart: the stats press does not open the log', async () => {
    const onOpen = jest.fn();
    const onLog = jest.fn();
    const view = await renderCard(onOpen, onLog);

    await fireEvent.press(view.getByRole('button', { name: LABEL }));

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onLog).not.toHaveBeenCalled();
  });

  it('hides the card contents from screen readers behind its one label', async () => {
    const view = await renderCard();

    expect(view.getByTestId('home-reading-stats-card')).toHaveProp('accessibilityLabel', LABEL);
  });

  it('shows the English wording', async () => {
    const view = await renderUi(
      <HomeReadingStatsCard
        onLog={jest.fn()}
        onOpen={jest.fn()}
        streak={9}
        target={5}
        todayPages={3}
        weekDays={week}
        weekPages={21}
      />,
      { locale: 'en' },
    );

    expect(view.getByRole('header', { name: 'Your reading' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'All stats' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Log your reading' })).toBeOnTheScreen();
    expect(
      view.getByRole('button', {
        name: 'Your reading: 9 days in a row, today 3 of 5 pages, this week 21 pages. All stats',
      }),
    ).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(featureComponentLiterals('features/reading-stats/components/HomeReadingStatsCard.tsx')).toEqual([]);
  });
});
