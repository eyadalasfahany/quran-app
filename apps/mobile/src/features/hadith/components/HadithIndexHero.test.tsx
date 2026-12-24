import { Text } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { HadithIndexHero } from './HadithIndexHero';
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }),
}));


describe('HadithIndexHero', () => {
  it.each(locales)('renders the block in the arch in %s', async (locale) => {
    await renderUi(<HadithIndexHero lastRead={<Text>[كتلة]</Text>} onBack={jest.fn()} />, { locale });
    expect(screen.getByText('[كتلة]')).toBeOnTheScreen();
    expect(screen.getByTestId('hadith-index-hero')).toBeOnTheScreen();
  });

  it('shows the title in the top row when given', async () => {
    await renderUi(<HadithIndexHero lastRead={<Text>[كتلة]</Text>} title="[العنوان]" />);
    expect(screen.getByRole('header', { name: '[العنوان]' })).toBeOnTheScreen();
  });

  it('calls onBack from the back button', async () => {
    const onBack = jest.fn();
    await renderUi(<HadithIndexHero lastRead={<Text>[كتلة]</Text>} onBack={onBack} />);
    fireEvent.press(screen.getByTestId('hadith-index-hero-back'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('has no raw colour literal', () => {
    expect(rawColorLiteralsInFeature('src/features/hadith/components/HadithIndexHero.tsx')).toEqual([]);
  });
});
