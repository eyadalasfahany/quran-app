import { Text } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';
import { themes } from '@/core/theme';

import { Chip } from './Chip';

const colors = themes.light.colors;

describe('Chip', () => {
  it('shows content after the label when given a trailing slot', async () => {
    await renderUi(<Chip label="ج.م · EGP" onPress={() => undefined} selected={false} trailing={<Text>chevron</Text>} />);
    expect(screen.getByText('chevron')).toBeTruthy();
    expect(screen.getByText('ج.م · EGP')).toBeTruthy();
  });

  it('renders an unselected button chip in the gold chip fill by default', async () => {
    const view = await renderUi(<Chip label="الكل" onPress={() => undefined} selected={false} />);
    const chip = view.getByRole('button', { name: 'الكل' });

    expect(chip.props.accessibilityState).toMatchObject({ selected: false });
    expect(flatStyle(chip.props.style)).toMatchObject({
      backgroundColor: colors.chip,
      borderColor: colors.chip,
    });
    expect(flatStyle(chip.props.style).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('fills a selected chip with brand and draws its label in onBrand', async () => {
    const view = await renderUi(<Chip label="الميسر" onPress={() => undefined} selected />);

    expect(flatStyle(view.getByRole('button').props.style).backgroundColor).toBe(colors.brand);
    expect(flatStyle(view.getByText('الميسر').props.style).color).toBe(colors.onBrand);
  });

  it('is a radio with a checked state in a single-choice group', async () => {
    const view = await renderUi(<Chip label="ابن كثير" onPress={() => undefined} role="radio" selected />);

    expect(view.getByRole('radio', { name: 'ابن كثير' }).props.accessibilityState).toMatchObject({ checked: true });
  });

  it.each([
    ['sheet', 999],
    ['panel', 999],
  ] as const)('makes the %s chip a pill of radius %s, with the frame padding', async (layout, radius) => {
    const view = await renderUi(<Chip label="ابن كثير" layout={layout} onPress={jest.fn()} selected={false} testID="chip" />);

    expect(flatStyle(view.getByTestId('chip').props.style)).toMatchObject({
      borderRadius: radius,
      paddingHorizontal: 14,
    });
  });

  it('calls onPress', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<Chip label="السور" onPress={onPress} selected={false} />);

    await fireEvent.press(view.getByRole('button'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each(locales)('lays the label in a logical row (%s)', async (locale) => {
    const view = await renderUi(<Chip label="l" onPress={() => undefined} selected={false} />, { locale });

    expect(flatStyle(view.getByRole('button').props.style)).toMatchObject({
      flexDirection: 'row',
      paddingHorizontal: 14,
    });
  });

  it('keeps a multi-word label on one line, so Android never clips its last word', async () => {
    const view = await renderUi(<Chip label="تفسير ابن كثير" onPress={() => {}} selected={false} />);

    expect(view.getByText('تفسير ابن كثير').props.numberOfLines).toBe(1);
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('Chip.tsx')).toEqual([]);
  });
});
