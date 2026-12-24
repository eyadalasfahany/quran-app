import { fireEvent, within } from '@testing-library/react-native';
import { Text } from 'react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';

import { ArchTile } from './ArchTile';

const hidden = { includeHiddenElements: true } as const;
const base = { accessibilityLabel: 'عنصر، نص', title: 'عنوان', testID: 'tile' };

describe('ArchTile', () => {
  it.each([
    ['grid', 24],
    ['list', 20],
  ] as const)('draws the %s title at its default size with lineHeight 1.6 times it', async (mode, size) => {
    const view = await renderUi(<ArchTile {...base} mode={mode} onPress={jest.fn()} />);

    expect(flatStyle(view.getByText('عنوان').props.style)).toMatchObject({ fontSize: size, lineHeight: Math.round(size * 1.6) });
  });

  it('takes a title size of its own', async () => {
    const view = await renderUi(<ArchTile {...base} mode="grid" onPress={jest.fn()} titleSize={30} />);

    expect(flatStyle(view.getByText('عنوان').props.style)).toMatchObject({ fontSize: 30, lineHeight: 48 });
  });

  it('is one button named by its label, and calls onPress from the body', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<ArchTile {...base} mode="grid" onPress={onPress} />);

    await fireEvent.press(view.getByRole('button', { name: 'عنصر، نص' }));

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(view.getByTestId('tile-body')).toBeOnTheScreen();
  });

  it('keeps the action beside the body, not inside it', async () => {
    const onAction = jest.fn();
    const view = await renderUi(
      <ArchTile {...base} action={<Text accessibilityRole="button" onPress={onAction}>تحميل</Text>} mode="list" onPress={jest.fn()} />,
    );
    await fireEvent.press(view.getByText('تحميل'));

    expect(within(view.getByTestId('tile-body')).queryByText('تحميل')).toBeNull();
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('dims only the body when dimmed', async () => {
    const view = await renderUi(<ArchTile {...base} dimmed mode="grid" onPress={jest.fn()} />);

    expect(flatStyle(view.getByTestId('tile-body').props.style)).toMatchObject({ opacity: 0.5 });
    expect(flatStyle(view.getByTestId('tile').props.style)).not.toMatchObject({ opacity: 0.5 });
  });

  it('draws the badge from its number or label, or a badge given', async () => {
    const byNumber = await renderUi(<ArchTile {...base} mode="grid" number={7} onPress={jest.fn()} />);
    const byLabel = await renderUi(<ArchTile {...base} label="12a" mode="grid" onPress={jest.fn()} />);
    const custom = await renderUi(<ArchTile {...base} badge={<Text>شارة</Text>} mode="grid" onPress={jest.fn()} />);

    expect(byNumber.getByText('٧', hidden)).toBeTruthy();
    expect(byLabel.getByText('12a', hidden)).toBeTruthy();
    expect(custom.getByText('شارة')).toBeOnTheScreen();
  });

  it('draws the cover, the meta and the footer when given', async () => {
    const view = await renderUi(
      <ArchTile {...base} cover={<Text>غلاف</Text>} footer={<Text>شريط</Text>} meta="وصف قصير" mode="grid" onPress={jest.fn()} />,
    );

    expect(view.getByText('غلاف')).toBeOnTheScreen();
    expect(view.getByText('وصف قصير')).toBeOnTheScreen();
    expect(view.getByText('شريط')).toBeOnTheScreen();
  });

  it.each([...locales].flatMap((locale) => [[locale, 'grid'], [locale, 'list']]))('renders in %s as a %s', async (locale, mode) => {
    const view = await renderUi(<ArchTile {...base} meta="نص" mode={mode as 'grid' | 'list'} onPress={jest.fn()} />, { locale });

    expect(view.getByRole('button', { name: 'عنصر، نص' })).toBeOnTheScreen();
  });

  it('uses the muted ink for the meta in the dark theme', async () => {
    const light = await renderUi(<ArchTile {...base} meta="نص" mode="list" onPress={jest.fn()} />);
    const dark = await renderUi(<ArchTile {...base} meta="نص" mode="list" onPress={jest.fn()} />, { theme: 'dark' });

    expect(flatStyle(dark.getByText('نص').props.style).color).not.toBe(flatStyle(light.getByText('نص').props.style).color);
  });

  it('uses no raw colour values', () => {
    expect(rawColorLiterals('ArchTile.tsx')).toEqual([]);
  });
});
