import { fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { TajweedLegendSheet } from './TajweedLegendSheet';
import { reportOncePerDay } from '@/features/rewards/recording/buffer';

jest.mock('@/features/rewards/recording/buffer', () => ({
  deferActivity: jest.fn(),
  reportActivity: jest.fn(),
  reportOncePerDay: jest.fn(),
  subscribeActivity: jest.fn(),
}));

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
}));

const SOURCE = join(__dirname, 'TajweedLegendSheet.tsx');

const ROWS = ['darkred', 'red', 'orange', 'gold', 'green', 'lightblue', 'darkblue', 'grey'] as const;

describe('TajweedLegendSheet', () => {
  beforeEach(() => {
    jest.mocked(router.back).mockClear();
  });

  it.each(locales)('renders the title, the eight rules in order and the note in %s', async (locale) => {
    const view = await renderUi(<TajweedLegendSheet />, { locale });

    expect(view.getByRole('header', { name: locale === 'en' ? 'Tajweed colour guide' : 'دليل ألوان التجويد' })).toBeOnTheScreen();
    for (const row of ROWS) {
      expect(view.getByTestId(`tajweed-legend-${row}`)).toBeOnTheScreen();
    }
    expect(view.getAllByLabelText(/.+, .+/)).toHaveLength(ROWS.length);
    expect(view.getByText(
      locale === 'en'
        ? 'Colouring is automatic, from open data (quran-tajweed and quran.ws, CC BY 4.0), for the Hafs reading. It helps reading and does not replace learning from a teacher.'
        : 'التلوين آلي من بيانات مفتوحة (quran-tajweed وquran.ws، رخصة CC BY 4.0) على رواية حفص، وهو عون على القراءة لا يغني عن التلقي من معلّم.',
    )).toBeOnTheScreen();
  });

  it('closes back to the settings with the close button', async () => {
    const view = await renderUi(<TajweedLegendSheet />, { locale: 'en' });

    fireEvent.press(view.getByRole('button', { name: 'Close' }));

    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('has no raw hex colours in its file', () => {
    expect(readFileSync(SOURCE, 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(/);
  });

  it('keeps the title in the large header style', async () => {
    const view = await renderUi(<TajweedLegendSheet />, { locale: 'en' });
    expect(flatStyle(view.getByTestId('tajweed-legend-title').props.style)).toMatchObject({ fontSize: 22 });
  });
});


describe('TajweedLegendSheet feature use', () => {
  it('marks the tajweed feature once a day when the legend opens', async () => {
    await renderUi(<TajweedLegendSheet />);
    expect(reportOncePerDay).toHaveBeenCalledWith('feature:tajweed');
  });
});
