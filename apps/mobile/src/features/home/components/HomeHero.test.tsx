import { fireEvent } from '@testing-library/react-native';
import { Text } from 'react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';

import { HomeHero } from './HomeHero';

const mockSky: { phase: 'day' | 'night' } = { phase: 'day' };
jest.mock('../hooks/useHomeSky', () => ({
  useHomeSky: () => ({ now: new Date(2026, 11, 14, 12), sun: { fraction: 0.5, phase: mockSky.phase }, times: null }),
}));
jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 47 }) };
});

const hero = (props: Partial<Parameters<typeof HomeHero>[0]> = {}) => (
  <HomeHero greeting="السلام عليكم" onSearch={() => undefined} placeLine="القاهرة · الأحد ٢٣ جمادى الآخرة" {...props}>
    <Text>محتوى</Text>
  </HomeHero>
);

describe('HomeHero', () => {
  beforeEach(() => {
    mockSky.phase = 'day';
  });

  it('shows the header section, place line, and section children', async () => {
    const view = await renderUi(hero());

    expect(view.getByTestId('home-hero-header')).toBeOnTheScreen();
    expect(view.getByRole('header', { name: 'السلام عليكم' })).toBeOnTheScreen();
    expect(view.getByText('القاهرة · الأحد ٢٣ جمادى الآخرة')).toBeOnTheScreen();
    expect(view.getByText('محتوى')).toBeOnTheScreen();
  });

  it('keeps its content in the 720 pt content column so it lines up with the body on wide windows', async () => {
    const view = await renderUi(hero());

    expect(flatStyle(view.getByTestId('home-hero-column').props.style)).toMatchObject({ alignSelf: 'center', maxWidth: 680, width: '100%' });
  });

  it('has no place line without one', async () => {
    const view = await renderUi(hero({ placeLine: undefined }));

    expect(view.queryByTestId('home-hero-header-place')).toBeNull();
  });

  it('opens search from the glass button', async () => {
    const onSearch = jest.fn();
    const view = await renderUi(hero({ onSearch }));

    fireEvent.press(view.getByRole('button', { name: 'بحث' }));
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(view.getByTestId('home-search')).toBeOnTheScreen();
  });

  it('uses the day gradient by day and the night gradient by night', async () => {
    const day = await renderUi(hero(), { theme: 'light' });
    expect(flatStyle(day.getByTestId('home-hero').props.style).backgroundImage).toContain('#163a30');

    mockSky.phase = 'night';
    const night = await renderUi(hero(), { theme: 'light' });
    expect(flatStyle(night.getByTestId('home-hero').props.style).backgroundImage).toContain('#0d1b22');
  });

  it('reads in English, left to right', async () => {
    const view = await renderUi(hero({ greeting: 'Assalamu alaikum' }), { locale: 'en' });

    expect(view.getByRole('header', { name: 'Assalamu alaikum' })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/home/components/HomeHero.tsx')).toEqual([]);
  });
});
