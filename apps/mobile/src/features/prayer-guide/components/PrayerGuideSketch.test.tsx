import { screen } from '@testing-library/react-native';

import { themes } from '@/core/theme';
import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { useGuideImage } from '../hooks/useGuideImage';
import { PrayerGuideSketch } from './PrayerGuideSketch';

jest.mock('../hooks/useGuideImage', () => ({ useGuideImage: jest.fn() }));

const flat = (style: unknown) => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));

describe('PrayerGuideSketch', () => {
  beforeEach(() => {
    jest.mocked(useGuideImage).mockReturnValue({ status: 'ready', uri: 'file:///guide/ruku.webp' });
  });

  it('is labelled as an image with the step title, in Arabic', async () => {
    await renderUi(<PrayerGuideSketch id="ruku" title="الركوع" />);

    expect(screen.getByRole('image', { name: 'رسم توضيحي: الركوع' })).toBeOnTheScreen();
  });

  it('uses the same label in English', async () => {
    await renderUi(<PrayerGuideSketch id="ruku" title="Bowing (ruku)" />, { locale: 'en' });

    expect(screen.getByRole('image', { name: 'Drawing: Bowing (ruku)' })).toBeOnTheScreen();
  });

  it('draws the downloaded image tinted brand on the paper card', async () => {
    await renderUi(<PrayerGuideSketch id="ruku" title="الركوع" />);

    const image = screen.getByTestId('prayer-guide-sketch-image');
    expect(image.props.source).toEqual({ uri: 'file:///guide/ruku.webp' });
    expect(flat(image.props.style).tintColor).toBe(themes.light.colors.brand);
  });

  it('keeps a warm paper card and dark ink in dark mode', async () => {
    await renderUi(<PrayerGuideSketch id="ruku" title="الركوع" />, { theme: 'dark' });

    expect(flat(screen.getByTestId('prayer-guide-sketch').props.style).backgroundColor).toBe(themes.sepia.colors.surface);
    expect(flat(screen.getByTestId('prayer-guide-sketch-image').props.style).tintColor).toBe(themes.light.colors.brand);
  });

  it('shows a spinner while the image downloads', async () => {
    jest.mocked(useGuideImage).mockReturnValue({ status: 'loading' });
    await renderUi(<PrayerGuideSketch id="ruku" title="الركوع" />);

    expect(screen.getByTestId('prayer-guide-sketch-loading')).toBeOnTheScreen();
  });

  it('says the picture shows once online when it cannot download', async () => {
    jest.mocked(useGuideImage).mockReturnValue({ status: 'unavailable' });
    await renderUi(<PrayerGuideSketch id="ruku" title="الركوع" />);

    // The card is one accessible image, so its text is read through the note's testID.
    expect(screen.getByTestId('prayer-guide-sketch-offline')).toHaveTextContent('تظهر الصورة عند الاتصال بالإنترنت');
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerGuideSketch.tsx')).toEqual([]);
  });
});
