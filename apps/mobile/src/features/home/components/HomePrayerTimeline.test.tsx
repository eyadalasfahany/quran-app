import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { HomePrayerTimeline } from './HomePrayerTimeline';

const at = (hour: number, minute = 0) => new Date(2026, 11, 14, hour, minute);
const mockSky: { times: Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', Date> | null; now: Date } = {
  now: at(16, 0),
  times: null,
};
jest.mock('../hooks/useHomeSky', () => ({
  useHomeSky: () => ({ now: mockSky.now, sun: null, times: mockSky.times }),
}));

const times = { asr: at(15, 12), dhuhr: at(11, 54), fajr: at(5, 2), isha: at(19, 0), maghrib: at(17, 38) };

describe('HomePrayerTimeline', () => {
  beforeEach(() => {
    mockSky.now = at(16, 0);
    mockSky.times = times;
  });

  it('is a labelled list of five prayer chips, in Fajr to Isha order', async () => {
    const view = await renderUi(<HomePrayerTimeline testID="tl" />);

    expect(view.getByLabelText('مواقيت الصلاة اليوم').props.accessibilityRole).toBe('list');
    expect(view.getByLabelText('الفجر ٥:٠٢ ص، انقضت')).toBeOnTheScreen();
    expect(view.getByLabelText('العصر ٣:١٢ م، انقضت')).toBeOnTheScreen();
    expect(view.getByLabelText('المغرب ٥:٣٨ م، القادمة')).toBeOnTheScreen();
    expect(view.getByLabelText('العشاء ٧:٠٠ م')).toBeOnTheScreen();
  });

  it('names Dhuhr الجمعة on a Friday', async () => {
    mockSky.times = { ...times, dhuhr: new Date(2026, 11, 18, 11, 54) };
    const view = await renderUi(<HomePrayerTimeline testID="tl" />);

    expect(view.getByLabelText(/^الجمعة ١١:٥٤/)).toBeOnTheScreen();
    expect(view.queryByLabelText(/^الظهر/)).toBeNull();
  });

  it('grows the gold track to the last done prayer', async () => {
    const view = await renderUi(<HomePrayerTimeline testID="tl" />);

    // Fajr, Dhuhr and Asr are done, so the track reaches Asr (index 2 of 4).
    expect(flatStyle(view.getByTestId('tl-elapsed').props.style)).toMatchObject({ width: '50%' });
  });

  it('starts the track at the start edge before any prayer is done', async () => {
    mockSky.now = at(1, 0);
    const view = await renderUi(<HomePrayerTimeline testID="tl" />);

    expect(flatStyle(view.getByTestId('tl-elapsed').props.style)).toMatchObject({ width: '0%' });
  });

  it('is hidden without a location', async () => {
    mockSky.times = null;
    const view = await renderUi(<HomePrayerTimeline testID="tl" />);

    expect(view.queryByLabelText('مواقيت الصلاة اليوم')).toBeNull();
  });

  it('reads in English', async () => {
    const view = await renderUi(<HomePrayerTimeline testID="tl" />, { locale: 'en' });

    expect(view.getByLabelText("Today's prayer times").props.accessibilityRole).toBe('list');
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/home/components/HomePrayerTimeline.tsx')).toEqual([]);
  });
});
