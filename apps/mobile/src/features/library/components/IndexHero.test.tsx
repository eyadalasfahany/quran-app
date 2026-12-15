import { fireEvent } from '@testing-library/react-native';
import { Text } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { IndexHero } from './IndexHero';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }),
}));

describe('IndexHero', () => {
  it.each([
    ['ar', 'الفهرس', '١١٤ سورة'],
    ['en', 'Index', '114 surahs'],
  ] as const)('shows the title as a header and the surah count in %s', async (locale, title, count) => {
    const view = await renderUi(<IndexHero caption={count} title={title} />, { locale });

    expect(view.getByRole('header', { name: title })).toBeOnTheScreen();
    expect(view.getByText(count)).toBeOnTheScreen();
  });

  it('draws a back button on pushed screens and calls onBack', async () => {
    const onBack = jest.fn();
    const view = await renderUi(<IndexHero onBack={onBack} />);

    await fireEvent.press(view.getByTestId('index-hero-back'));

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(view.queryByRole('header')).toBeNull();
  });

  it('places the last-read slot when given, and nothing otherwise', async () => {
    const withSlot = await renderUi(<IndexHero lastRead={<Text>slot</Text>} />);
    expect(withSlot.getByText('slot')).toBeOnTheScreen();
    withSlot.unmount();

    const without = await renderUi(<IndexHero />);
    expect(without.queryByText('slot')).toBeNull();
  });

  it('uses no raw colour values', () => {
    expect(featureComponentLiterals('features/library/components/IndexHero.tsx')).toEqual([]);
  });
});
