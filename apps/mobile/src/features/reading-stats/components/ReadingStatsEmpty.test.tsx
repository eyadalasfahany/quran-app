import { fireEvent } from '@testing-library/react-native';

import { featureComponentLiterals } from '../../../../jest/ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { ReadingStatsEmpty } from './ReadingStatsEmpty';

describe('ReadingStatsEmpty', () => {
  it('shows the title, the body, the goal line and the continue button in Arabic', async () => {
    const view = await renderUi(<ReadingStatsEmpty onContinue={jest.fn()} target={1} />);

    expect(view.getByRole('header', { name: 'لم تُسجَّل قراءة بعد' })).toBeOnTheScreen();
    expect(view.getByText(/سجّل ما قرأته كل يوم/)).toBeOnTheScreen();
    expect(view.getByText('هدفك صفحة واحدة يوميًا')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'تابع القراءة' })).toBeOnTheScreen();
  });

  it('calls onContinue from the continue button', async () => {
    const onContinue = jest.fn();
    const view = await renderUi(<ReadingStatsEmpty onContinue={onContinue} target={5} />);

    await fireEvent.press(view.getByRole('button', { name: 'تابع القراءة' }));

    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it('shows the goal in plural Arabic for a larger target', async () => {
    const view = await renderUi(<ReadingStatsEmpty onContinue={jest.fn()} target={5} />);

    expect(view.getByText('هدفك ٥ صفحات يوميًا')).toBeOnTheScreen();
  });

  it('shows the English wording', async () => {
    const view = await renderUi(<ReadingStatsEmpty onContinue={jest.fn()} target={1} />, { locale: 'en' });

    expect(view.getByRole('header', { name: 'No reading recorded yet' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Continue reading' })).toBeOnTheScreen();
    expect(view.getByText('Goal: 1 page a day')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(featureComponentLiterals('features/reading-stats/components/ReadingStatsEmpty.tsx')).toEqual([]);
  });

  it('draws the 64 pt brand chart tile above the title and the goal in a gold chip', async () => {
    const view = await renderUi(<ReadingStatsEmpty onContinue={jest.fn()} target={1} />);
    const tile = view.getByTestId('reading-stats-empty-icon', { includeHiddenElements: true });

    expect(tile).toHaveStyle({ height: 64, width: 64 });
    expect(view.getByTestId('reading-stats-empty-goal')).toBeOnTheScreen();
  });
});
