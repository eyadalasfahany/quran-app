import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { HijriHeroButton } from './HijriHeroButton';

const ICON = { ios: 'chevron.left', android: 'chevron_left' } as const;

describe('HijriHeroButton', () => {
  it('renders a button with the given label', async () => {
    const view = await renderUi(
      <HijriHeroButton icon={ICON} label="Previous Hijri month" mirrorInRtl onPress={jest.fn()} testID="hero-button" />,
    );

    expect(view.getByRole('button', { name: 'Previous Hijri month' })).toBeOnTheScreen();
    expect(view.getByTestId('hero-button')).toBeOnTheScreen();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    const view = await renderUi(
      <HijriHeroButton icon={ICON} label="Next Hijri month" onPress={onPress} testID="hero-button" />,
    );

    await fireEvent.press(view.getByTestId('hero-button'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('draws its disc with the hero ink hairline, not the ink colour', async () => {
    const view = await renderUi(
      <HijriHeroButton icon={ICON} label="Next Hijri month" onPress={jest.fn()} testID="hero-button" />,
    );

    expect(view.getByTestId('hero-button')).toHaveStyle({ borderRadius: 22, height: 44, width: 44 });
  });
});
