import { fireEvent } from '@testing-library/react-native';
import { Text } from 'react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';
import { themes } from '@/core/theme';

import { IndexCard } from './IndexCard';
import { V2IconTile } from './V2IconTile';

const hidden = { includeHiddenElements: true } as const;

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

  it('draws the badge label instead of the number', async () => {
    const view = await renderUi(<IndexCard {...props} label="12a" number={12} onPress={jest.fn()} />);

    expect(view.getByText('12a', hidden)).toBeTruthy();
  });

  it('keeps the title to one line by default and 40 pt tall at size 23', async () => {
    const view = await renderUi(<IndexCard {...props} onPress={jest.fn()} />);
    const title = view.getByText('الفاتحة');

    expect(title.props.numberOfLines).toBe(1);
    expect(title.props.style).toMatchObject({ fontSize: 23, lineHeight: 40 });
  });

  it('lifts the title limit with titleLines 0 and scales the line height with titleSize', async () => {
    const view = await renderUi(<IndexCard {...props} onPress={jest.fn()} titleLines={0} titleSize={30} />);
    const title = view.getByText('الفاتحة');

    expect(title.props.numberOfLines).toBeUndefined();
    expect(title.props.style).toMatchObject({ fontSize: 30, lineHeight: 52 });
  });

  it('shows a chevron only when asked, and keeps it hidden from screen readers', async () => {
    const plain = await renderUi(<IndexCard {...props} onPress={jest.fn()} />);
    const withChevron = await renderUi(<IndexCard {...props} chevron onPress={jest.fn()} />);

    expect(plain.queryByTestId('card-chevron', hidden)).toBeNull();
    expect(withChevron.getByTestId('card-chevron', hidden).props.accessibilityElementsHidden).toBe(true);
  });

  it('shows the meta in the muted ink in the dark theme', async () => {
    const light = await renderUi(<IndexCard {...props} onPress={jest.fn()} />);
    const dark = await renderUi(<IndexCard {...props} onPress={jest.fn()} />, { theme: 'dark' });

    expect(dark.getByText('مكية · ٧ آيات').props.style).not.toMatchObject(light.getByText('مكية · ٧ آيات').props.style);
  });

  it('uses no raw colour values', () => {
    expect(rawColorLiterals('IndexCard.tsx')).toEqual([]);
  });

  it('takes a leading tile in the badge place, or none', async () => {
    const tile = await renderUi(
      <IndexCard accessibilityLabel="بطاقة" leading={<V2IconTile icon={{ ios: 'pencil', android: 'edit' }} />} onPress={jest.fn()} testID="card" title="عنوان" />,
    );
    expect(tile.getByTestId('v2-icon-tile', { includeHiddenElements: true })).toBeTruthy();
    expect(tile.queryByTestId('card-number', { includeHiddenElements: true })).toBeNull();
  });

  it('draws the green card in its brand tone, with light text', async () => {
    const view = await renderUi(<IndexCard accessibilityLabel="بطاقة" leading={null} meta="سطر" onPress={jest.fn()} testID="card" title="عنوان" tone="brand" />);

    expect(flatStyle(view.getByTestId('card').props.style).backgroundImage).toContain('linear-gradient');
    expect(flatStyle(view.getByText('عنوان').props.style).color).toBe(themes.light.colors.heroInk);
  });
});
