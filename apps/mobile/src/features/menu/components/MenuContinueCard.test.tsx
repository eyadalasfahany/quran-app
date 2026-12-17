import { fireEvent, screen } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { MenuContinueCard } from './MenuContinueCard';

const card = {
  caption: 'تابع القراءة',
  title: 'البقرة',
  preview: 'الآية ٢٥٥ · صفحة ٤٢',
  testID: 'menu-card-continue-reading',
};

describe('MenuContinueCard', () => {
  it('shows the surah in Amiri and the saved ayah and page, with the caption spoken only', async () => {
    await renderUi(<MenuContinueCard {...card} onPress={jest.fn()} />);

    expect(screen.queryByText('تابع القراءة')).toBeNull();
    expect(screen.getByTestId('menu-card-continue-reading-title')).toHaveTextContent('البقرة');
    expect(screen.getByTestId('menu-card-continue-reading-preview')).toHaveTextContent('الآية ٢٥٥ · صفحة ٤٢');
  });

  it('is one button labelled with its caption, title and preview', async () => {
    await renderUi(<MenuContinueCard {...card} onPress={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'تابع القراءة، البقرة، الآية ٢٥٥ · صفحة ٤٢' })).toBeOnTheScreen();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    await renderUi(<MenuContinueCard {...card} onPress={onPress} />);

    await fireEvent.press(screen.getByTestId('menu-card-continue-reading'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each(locales)('labels the card in %s', async (locale) => {
    await renderUi(<MenuContinueCard caption="Continue reading" onPress={jest.fn()} preview="Ayah 255" testID="c" title="Al-Baqarah" />, {
      locale,
    });

    const name = locale === 'ar' ? 'Continue reading، Al-Baqarah، Ayah 255' : 'Continue reading, Al-Baqarah, Ayah 255';
    expect(screen.getByRole('button', { name })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/menu/components/MenuContinueCard.tsx')).toEqual([]);
  });
});
