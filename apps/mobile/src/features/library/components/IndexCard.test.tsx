import { fireEvent } from '@testing-library/react-native';
import { Text } from 'react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { IndexCard } from './IndexCard';

const props = { accessibilityLabel: 'الفاتحة، ٧ آيات', meta: 'مكية · ٧ آيات', number: 1, title: 'الفاتحة', testID: 'card' };

describe('IndexCard', () => {
  it('shows the title, meta and trailing note', async () => {
    const view = await renderUi(<IndexCard {...props} onPress={jest.fn()} trailing="ص ١" />);

    expect(view.getByText('الفاتحة')).toBeOnTheScreen();
    expect(view.getByText('مكية · ٧ آيات')).toBeOnTheScreen();
    expect(view.getByText('ص ١')).toBeOnTheScreen();
  });

  it('omits the trailing note when none is given', async () => {
    const view = await renderUi(<IndexCard {...props} onPress={jest.fn()} />);

    expect(view.queryByText('ص ١')).toBeNull();
  });

  it('is one button named by its label and calls onPress', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<IndexCard {...props} onPress={onPress} />);

    await fireEvent.press(view.getByRole('button', { name: 'الفاتحة، ٧ آيات' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each(locales)('renders in %s', async (locale) => {
    const view = await renderUi(<IndexCard {...props} accessibilityLabel="Al-Fatihah" onPress={jest.fn()} />, { locale });

    expect(view.getByRole('button', { name: 'Al-Fatihah' })).toBeOnTheScreen();
  });

  it('draws an end accessory and leaves out an empty meta line', async () => {
    const view = await renderUi(<IndexCard accessibilityLabel="x" number={1} onPress={jest.fn()} testID="card" title="t" trailingAccessory={<Text>acc</Text>} />);

    expect(view.getByText('acc')).toBeOnTheScreen();
    expect(view.queryByText('مكية · ٧ آيات')).toBeNull();
  });

  it('uses no raw colour values', () => {
    expect(featureComponentLiterals('features/library/components/IndexCard.tsx')).toEqual([]);
  });
});
