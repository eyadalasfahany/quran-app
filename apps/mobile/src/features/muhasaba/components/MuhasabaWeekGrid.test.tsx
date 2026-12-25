import { fireEvent } from '@testing-library/react-native';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';

import { buildDay } from '../data/day';
import { weekKeys } from '../data/day-key';
import { DEFAULT_MUHASABA_SETTINGS } from '../data/settings';
import { MuhasabaWeekGrid } from './MuhasabaWeekGrid';

const days = weekKeys('2026-12-19').map((date) =>
  buildDay({ date, settings: DEFAULT_MUHASABA_SETTINGS, hijri: null, marks: new Map([['night-prayer', true]]), known: new Set() }),
);

describe('MuhasabaWeekGrid', () => {
  it('has a column per day, a dash for Friday’s deeds on the others, and opens a day', async () => {
    const onOpenDay = jest.fn();
    const view = await renderUi(<MuhasabaWeekGrid days={days} onOpenDay={onOpenDay} testID="grid" today="2026-12-25" />, { locale: 'en' });
    expect(view.getAllByRole('button')).toHaveLength(7);
    expect(view.getAllByText('–')).toHaveLength(6);
    expect(flatStyle(view.getByTestId('grid-2026-12-21-night').props.style).height).toBeCloseTo((24 * 44) / 100);
    await fireEvent.press(view.getByRole('button', { name: 'Open Friday, 5%' }));
    expect(onOpenDay).toHaveBeenCalledWith('2026-12-25');
  });

  it('shows no number for a day to come', async () => {
    const view = await renderUi(<MuhasabaWeekGrid days={days} onOpenDay={jest.fn()} testID="grid" today="2026-12-24" />);
    expect(view.getByTestId('grid-2026-12-25').props.accessibilityState).toEqual({ disabled: true });
  });

  it('takes its colours from the theme', () => {
    expect(rawColorLiteralsInFeature('src/features/muhasaba/components/MuhasabaWeekGrid.tsx')).toEqual([]);
  });
});
