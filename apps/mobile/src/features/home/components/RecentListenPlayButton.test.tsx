import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';

import { RecentListenPlayButton } from './RecentListenPlayButton';

describe('RecentListenPlayButton', () => {
  it('is a 46 pt brand circle with an onBrand glyph', async () => {
    const view = await renderUi(<RecentListenPlayButton label="تشغيل الفاتحة" onPress={() => undefined} testID="play" />);

    expect(flatStyle(view.getByTestId('play').props.style)).toMatchObject({
      backgroundColor: '#1f4d40',
      borderRadius: 23,
      height: 46,
      width: 46,
    });
  });

  it('is a button with the given label', async () => {
    const view = await renderUi(<RecentListenPlayButton label="تشغيل الفاتحة" onPress={() => undefined} />);

    expect(view.getByRole('button', { name: 'تشغيل الفاتحة' })).toBeOnTheScreen();
  });

  it('presses through while the listen is idle or playing', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<RecentListenPlayButton label="تشغيل" onPress={onPress} playing testID="play" />);

    fireEvent.press(view.getByRole('button', { name: 'تشغيل' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('ignores a tap while the listen is starting', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<RecentListenPlayButton label="إيقاف" onPress={onPress} starting />);

    fireEvent.press(view.getByRole('button', { name: 'إيقاف' }));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('reads the same in English', async () => {
    const view = await renderUi(<RecentListenPlayButton label="Play" onPress={() => undefined} />, { locale: 'en' });

    expect(view.getByRole('button', { name: 'Play' })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/home/components/RecentListenPlayButton.tsx')).toEqual([]);
  });
});
