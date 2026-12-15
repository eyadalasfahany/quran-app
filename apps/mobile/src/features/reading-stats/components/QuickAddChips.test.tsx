import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { QuickAddChips } from './QuickAddChips';

describe('QuickAddChips', () => {
  it('shows the three quick adds in Arabic digits, with the juz chip', async () => {
    const view = await renderUi(<QuickAddChips onAdd={jest.fn()} />);

    expect(view.getByText('\u2066+٥\u2069')).toBeOnTheScreen();
    expect(view.getByText('\u2066+١٠\u2069')).toBeOnTheScreen();
    expect(view.getByText('\u2066+جزء\u2069')).toBeOnTheScreen();
  });

  it('adds 5, 10 and 20 pages (a juz) from the chips', async () => {
    const onAdd = jest.fn();
    const view = await renderUi(<QuickAddChips onAdd={onAdd} />);

    await fireEvent.press(view.getByRole('button', { name: 'إضافة ٥ صفحات' }));
    await fireEvent.press(view.getByRole('button', { name: 'إضافة ١٠ صفحات' }));
    await fireEvent.press(view.getByRole('button', { name: 'إضافة جزء، ٢٠ صفحة' }));

    expect(onAdd.mock.calls).toEqual([[5], [10], [20]]);
  });

  it('reads in English, with the plus on the left of each chip', async () => {
    const onAdd = jest.fn();
    const view = await renderUi(<QuickAddChips onAdd={onAdd} />, { locale: 'en' });

    expect(view.getByText('\u2066+5\u2069')).toBeOnTheScreen();
    expect(view.getByText('\u2066+10\u2069')).toBeOnTheScreen();
    expect(view.getByText('\u2066+Juz\u2069')).toBeOnTheScreen();
    await fireEvent.press(view.getByRole('button', { name: 'Add a juz, 20 pages' }));
    expect(onAdd).toHaveBeenCalledWith(20);
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/reading-stats/components/QuickAddChips.tsx')).toEqual([]);
  });
});
