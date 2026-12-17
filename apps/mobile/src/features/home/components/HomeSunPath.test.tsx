import { act } from '@testing-library/react-native';

import { skyAsr, skyAsrBare } from '../art/home-v2-art';

import { renderUi } from '../../../../jest/render-ui';

import { HomeSunPath } from './HomeSunPath';

const at = (hour: number, minute = 0) => new Date(2026, 11, 14, hour, minute);
const mockSky: {
  sun: { fraction: number; phase: 'day' | 'night' } | null;
  times: Record<"fajr" | "sunrise" | "dhuhr" | "asr" | "maghrib" | "isha", Date> | null;
} = { sun: null, times: null };
jest.mock('../hooks/useHomeSky', () => ({
  useHomeSky: () => ({ now: new Date(2026, 11, 14, 12), sun: mockSky.sun, times: mockSky.times }),
}));

const times = { asr: at(15, 12), dhuhr: at(11, 54), fajr: at(5, 2), isha: at(19, 0), maghrib: at(17, 38), sunrise: at(6, 30) };

// The arc needs the box's width, which the layout pass reports; Jest has no layout, so the test reports it.
async function layOut(root: { props: { onLayout?: (event: unknown) => void } }, width: number) {
  await act(async () => {
    root.props.onLayout?.({ nativeEvent: { layout: { width } } });
  });
}

describe('HomeSunPath', () => {
  beforeEach(() => {
    mockSky.sun = null;
    mockSky.times = null;
  });

  it('uses bare day sky art without the baked SVG sun disc', () => {
    expect(skyAsrBare).not.toContain('id="Vector_5"');
    expect(skyAsr).toContain('id="Vector_5"');
  });

  it('is hidden from accessibility and shows the sky with the mosque', async () => {
    const view = await renderUi(<HomeSunPath testID="path" />);
    const root = view.getByTestId('path', { includeHiddenElements: true });

    expect(root.props.accessibilityElementsHidden).toBe(true);
    await layOut(root, 350);
    expect(view.getByTestId('path-sky-wrap', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByTestId('path-sky', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('renders without crashing when idle motion is enabled', async () => {
    mockSky.sun = { fraction: 0.78, phase: 'day' };
    mockSky.times = times;
    const view = await renderUi(<HomeSunPath testID="path" />);
    await layOut(view.getByTestId('path', { includeHiddenElements: true }), 350);

    expect(view.getByTestId('path-orb-sun', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('draws the sun on the day arc, with the sunrise and Maghrib labels at its ends', async () => {
    mockSky.sun = { fraction: 0.5, phase: 'day' };
    mockSky.times = times;
    const view = await renderUi(<HomeSunPath testID="path" />);
    await layOut(view.getByTestId('path', { includeHiddenElements: true }), 350);

    expect(view.queryByTestId('path-moon')).toBeNull();
    expect(view.getByTestId('path-sky', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByTestId('path-mosque', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByTestId('path-dot-start', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByTestId('path-dot-end', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByTestId('path-noon-dot', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByText(/^الشروق/, { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByText(/^المغرب/, { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it.each([0, 0.95, 1])('keeps both end labels and lifts «الآن» above them when the sun is at %p', async (fraction) => {
    mockSky.sun = { fraction, phase: 'day' };
    mockSky.times = times;
    const view = await renderUi(<HomeSunPath testID="path" />);
    await layOut(view.getByTestId('path', { includeHiddenElements: true }), 350);

    const style = view.getByTestId('path-now', { includeHiddenElements: true }).props.style;
    expect(style.top + 22).toBeLessThan(120);
    expect(style.start).toBeGreaterThanOrEqual(0);
    expect(style.start + 88).toBeLessThanOrEqual(350);
    expect(view.getByText(/^المغرب/, { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByText(/^الشروق/, { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('names Dhuhr on the noon dot, marks the next prayer on the arc and shows «الآن» under the sun', async () => {
    mockSky.sun = { fraction: 0.5, phase: 'day' };
    mockSky.times = times;
    const view = await renderUi(<HomeSunPath testID="path" />);
    await layOut(view.getByTestId('path', { includeHiddenElements: true }), 350);

    expect(view.getByTestId('path-noon-label', { includeHiddenElements: true })).toHaveTextContent('الظهر');
    // Now is 12:00 in the mocked sky, so Asr (15:12) is next.
    expect(view.getByTestId('path-next-mark', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByTestId('path-next-label', { includeHiddenElements: true })).toHaveTextContent('العصر');
    expect(view.getByTestId('path-now', { includeHiddenElements: true })).toHaveTextContent(/^الآن/);
  });

  it('draws the moon, not the sun, at night, between Maghrib and Fajr', async () => {
    mockSky.sun = { fraction: 0.3, phase: 'night' };
    mockSky.times = times;
    const view = await renderUi(<HomeSunPath testID="path" />);
    await layOut(view.getByTestId('path', { includeHiddenElements: true }), 350);

    expect(view.queryByTestId('path-orb-sun')).toBeNull();
    expect(view.queryByTestId('path-noon-dot')).toBeNull();
    expect(view.getByTestId('path-moon', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByText(/^الفجر/, { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('shows only the art without a location', async () => {
    const view = await renderUi(<HomeSunPath testID="path" />);

    expect(view.queryByText(/^الشروق/, { includeHiddenElements: true })).toBeNull();
    expect(view.queryByTestId('path-orb-sun', { includeHiddenElements: true })).toBeNull();
  });
});
