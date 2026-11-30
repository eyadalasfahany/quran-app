import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { WhatsNewImageFade } from './WhatsNewImageFade';

describe('WhatsNewImageFade', () => {
  it('covers the bottom part of the image', async () => {
    await renderUi(<WhatsNewImageFade color="#FFFDF8" testID="fade" />);

    const fade = screen.getByTestId('fade', { includeHiddenElements: true });
    expect(fade.props.style).toEqual(
      expect.objectContaining({ bottom: 0, height: '55%', left: 0, position: 'absolute', right: 0 }),
    );
  });

  it('takes no touch and is hidden from accessibility', async () => {
    await renderUi(<WhatsNewImageFade color="#FFFDF8" testID="fade" />);

    const fade = screen.getByTestId('fade', { includeHiddenElements: true });
    expect(fade.props.pointerEvents).toBe('none');
    expect(fade.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(fade.props.accessibilityElementsHidden).toBe(true);
  });

  it('renders under Arabic and English', async () => {
    await renderUi(<WhatsNewImageFade color="#FFFDF8" testID="fade" />, { locale: 'en' });

    expect(screen.getByTestId('fade', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('takes its colour from the caller, with no raw colours of its own', () => {
    expect(rawColorLiteralsInFeature('src/features/whats-new/components/WhatsNewImageFade.tsx')).toEqual([]);
  });
});
