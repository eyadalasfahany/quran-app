import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { buildDay } from '../data/day';
import { DEFAULT_MUHASABA_SETTINGS } from '../data/settings';
import { MuhasabaDay } from './MuhasabaDay';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const NONE = new Map<string, number>();
const AVAILABLE = { azkar: true, duas: true };
const thursday = buildDay({ date: '2026-12-24', settings: DEFAULT_MUHASABA_SETTINGS, hijri: null, marks: new Map(), known: new Set() });

describe('MuhasabaDay', () => {
  it('opens the first unfinished section, and another when it is pressed', async () => {
    const view = await renderUi(<MuhasabaDay available={AVAILABLE} day={thursday} isToday onChange={jest.fn()} table="men" totals={NONE} />);
    expect(view.getByTestId('muhasaba-item-fajr')).toBeOnTheScreen();
    expect(view.queryByTestId('muhasaba-item-asr')).toBeNull();
    await fireEvent.press(view.getByRole('button', { name: /^العصر/ }));
    expect(view.getByTestId('muhasaba-item-asr')).toBeOnTheScreen();
  });

  it('gives the deed and its new state', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<MuhasabaDay available={AVAILABLE} day={thursday} isToday={false} onChange={onChange} table="men" totals={NONE} />);
    await fireEvent.press(view.getByTestId('muhasaba-item-fajr'));
    expect(onChange).toHaveBeenCalledWith('fajr', true);
  });
});
