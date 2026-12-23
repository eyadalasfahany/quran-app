import { Text } from 'react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';

import { NextPrayerHero } from './NextPrayerHero';

const PROPS = {
  prayerName: 'المغرب',
  time: '٥:٤٧',
  city: 'مكة المكرمة',
  sourceLabel: 'تلقائي',
  remaining: '١:٢٣',
  progress: 0.62,
};

describe('NextPrayerHero', () => {
  it.each(locales)('renders the eyebrow, name, place line and countdown (%s)', async (locale) => {
    const view = await renderUi(<NextPrayerHero {...PROPS} />, { locale });

    expect(view.getByTestId('salah-hero-name')).toHaveTextContent('المغرب');
    expect(view.getByTestId('salah-hero-place')).toHaveTextContent('٥:٤٧ · مكة المكرمة · تلقائي');
    expect(view.getByTestId('salah-hero-remaining')).toHaveTextContent(locale === 'ar' ? 'متبقٍ ١:٢٣' : '١:٢٣ left');
  });

  it('drops the city from the place line when location is automatic', async () => {
    const view = await renderUi(<NextPrayerHero {...PROPS} city={undefined} />);

    expect(view.getByTestId('salah-hero-place')).toHaveTextContent('٥:٤٧ · تلقائي');
  });

  it('fills the gold track by the progress fraction', async () => {
    const view = await renderUi(<NextPrayerHero {...PROPS} />);

    expect(flatStyle(view.getByTestId('salah-hero-progress').props.style).width).toBe('62%');
  });

  it('clamps an out-of-range progress', async () => {
    const view = await renderUi(<NextPrayerHero {...PROPS} progress={1.4} />);
    expect(flatStyle(view.getByTestId('salah-hero-progress').props.style).width).toBe('100%');

    await view.rerender(<NextPrayerHero {...PROPS} progress={-0.2} />);
    expect(flatStyle(view.getByTestId('salah-hero-progress').props.style).width).toBe('0%');
  });

  it('reads as one accessible block naming the prayer and the countdown', async () => {
    const view = await renderUi(<NextPrayerHero {...PROPS} />);

    expect(view.getByTestId('salah-hero').props.accessibilityLabel).toBe('الصلاة القادمة: المغرب ٥:٤٧، متبقٍ ١:٢٣، تلقائي');
  });

  it('says the place is the last known one in the accessible name (ADR 0086)', async () => {
    const view = await renderUi(<NextPrayerHero {...PROPS} sourceLabel="آخر موقع معروف" />);

    expect(view.getByTestId('salah-hero').props.accessibilityLabel).toContain('آخر موقع معروف');
  });

  it('uses the hero day gradient in dark mode too, from the dark hero tokens', async () => {
    const view = await renderUi(<NextPrayerHero {...PROPS} />, { theme: 'dark' });

    expect(flatStyle(view.getByTestId('salah-hero').props.style).backgroundImage).toContain(themes.dark.colors.heroDayTop);
  });

  it('switches to the night gradient after Maghrib', async () => {
    const view = await renderUi(<NextPrayerHero {...PROPS} night />);

    expect(flatStyle(view.getByTestId('salah-hero').props.style).backgroundImage).toContain(themes.light.colors.heroNightTop);
  });

  it('renders its children under the progress row', async () => {
    const view = await renderUi(
      <NextPrayerHero {...PROPS}>
        <Text testID="hero-child">child</Text>
      </NextPrayerHero>,
    );

    expect(view.getByTestId('hero-child')).toBeTruthy();
  });

  it('lays the progress track out in a row so RTL fills from the start edge', async () => {
    const view = await renderUi(<NextPrayerHero {...PROPS} />);

    expect(flatStyle(view.getByTestId('salah-hero-track').props.style).flexDirection).toBe('row');
  });

});
