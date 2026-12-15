import { fireEvent, screen } from '@testing-library/react-native';

import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { PrayerGuideInstallButton } from './PrayerGuideInstallButton';

describe('PrayerGuideInstallButton', () => {
  it('renders the download pill with its label in Arabic', async () => {
    await renderUi(<PrayerGuideInstallButton collection="صحيح مسلم" onPress={jest.fn()} testID="install" />);

    expect(screen.getByText('حمّل المجموعة لقراءة الحديث')).toBeOnTheScreen();
    const button = screen.getByRole('button', { name: 'حمّل صحيح مسلم لقراءة الحديث' });
    expect(button).toBeOnTheScreen();
    expect(flatStyle(button.props.style).minHeight).toBe(44);
    expect(flatStyle(button.props.style).backgroundColor).toBe(themes.light.colors.brandSurface);
    expect(button.props.hitSlop).toEqual({ top: 4, bottom: 4 });
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    await renderUi(<PrayerGuideInstallButton collection="صحيح مسلم" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'حمّل صحيح مسلم لقراءة الحديث' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('labels the pill in English', async () => {
    await renderUi(<PrayerGuideInstallButton collection="Sahih Muslim" onPress={jest.fn()} />, { locale: 'en' });

    expect(screen.getByRole('button', { name: 'Download Sahih Muslim to read the hadith' })).toBeOnTheScreen();
    expect(screen.getByText('Download the collection to read it')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerGuideInstallButton.tsx')).toEqual([]);
  });
});
