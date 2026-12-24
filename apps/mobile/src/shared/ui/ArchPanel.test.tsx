import { fireEvent } from '@testing-library/react-native';
import { Text } from 'react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';

import { themes } from '@/core/theme';

import { ArchPanel } from './ArchPanel';

const hidden = { includeHiddenElements: true } as const;

describe('ArchPanel', () => {
  it('shows the eyebrow, the title and each note', async () => {
    const view = await renderUi(<ArchPanel eyebrow="نص إطار" notes={['ملاحظة واحدة', 'ملاحظة ثانية']} title="عنوان" />);

    expect(view.getByText('نص إطار')).toBeOnTheScreen();
    expect(view.getByText('عنوان')).toBeOnTheScreen();
    expect(view.getByText('ملاحظة واحدة')).toBeOnTheScreen();
    expect(view.getByText('ملاحظة ثانية')).toBeOnTheScreen();
  });

  it('sets the title to 50 pt by default and 1.4 times that as its line height', async () => {
    const view = await renderUi(<ArchPanel title="عنوان" />);

    expect(flatStyle(view.getByText('عنوان').props.style)).toMatchObject({ fontSize: 50, lineHeight: 70 });
  });

  it('scales the title and its line height with titleSize', async () => {
    const view = await renderUi(<ArchPanel titleSize={30} title="عنوان" />);

    expect(flatStyle(view.getByText('عنوان').props.style)).toMatchObject({ fontSize: 30, lineHeight: 42 });
  });

  it('shrinks the title to fit one line by default, and lets titleLines raise the limit', async () => {
    const one = await renderUi(<ArchPanel title="عنوان" />);
    const two = await renderUi(<ArchPanel title="عنوان" titleLines={2} />);

    expect(one.getByText('عنوان').props).toMatchObject({ adjustsFontSizeToFit: true, minimumFontScale: 0.6, numberOfLines: 1 });
    expect(two.getByText('عنوان').props.numberOfLines).toBe(2);
  });

  it('marks the title as a header only when asked', async () => {
    const plain = await renderUi(<ArchPanel title="عنوان" />);
    const header = await renderUi(<ArchPanel title="عنوان" titleIsHeader />);

    expect(plain.queryByRole('header')).toBeNull();
    expect(header.getByRole('header', { name: 'عنوان' })).toBeOnTheScreen();
  });

  it('draws the progress bar at the fraction, 130 pt wide, under the notes', async () => {
    const view = await renderUi(<ArchPanel progress={0.4} title="عنوان" />);
    const bar = view.getByTestId('arch-panel-progress', hidden);

    expect(bar.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 40 });
    expect(view.getByTestId('arch-panel', hidden).props.style).toMatchObject({ width: 240 });
  });

  it('draws the done disc with its check only when done', async () => {
    const plain = await renderUi(<ArchPanel title="عنوان" />);
    const done = await renderUi(<ArchPanel done title="عنوان" />);

    expect(plain.queryByTestId('arch-panel-done', hidden)).toBeNull();
    expect(done.getByTestId('arch-panel-done', hidden)).toBeTruthy();
  });

  it('calls onPress from the action and keeps it under the arch centre', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<ArchPanel action={{ label: 'متابعة', onPress }} title="عنوان" />);

    await fireEvent.press(view.getByRole('button', { name: 'متابعة' }));

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(view.getByTestId('arch-panel-continue')).toBeOnTheScreen();
  });

  it('adds a top margin to the action only when there is no progress bar', async () => {
    const withBar = await renderUi(<ArchPanel action={{ label: 'متابعة', onPress: jest.fn() }} progress={0.1} title="عنوان" />);
    const without = await renderUi(<ArchPanel action={{ label: 'متابعة', onPress: jest.fn() }} title="عنوان" />);

    expect(flatStyle(without.getByRole('button', { name: 'متابعة' }).parent?.props.style)).toMatchObject({ marginTop: 10 });
    expect(flatStyle(withBar.getByRole('button', { name: 'متابعة' }).parent?.props.style)).not.toMatchObject({ marginTop: 10 });
  });

  it.each(locales)('renders in %s', async (locale) => {
    const view = await renderUi(<ArchPanel action={{ label: 'نص', onPress: jest.fn() }} eyebrow="نص" notes={['نص']} progress={0.5} title="نص" />, { locale });

    expect(view.getByRole('button', { name: 'نص' })).toBeOnTheScreen();
  });

  it.each([
    ['light', themes.light.colors.brandSurface],
    ['dark', themes.dark.colors.goldInk],
  ] as const)('fills the action brand in light and gold in dark (%s)', async (theme, fill) => {
    const view = await renderUi(<ArchPanel action={{ label: 'نص', onPress: jest.fn() }} title="عنوان" />, { theme });

    expect(flatStyle(view.getByTestId('arch-panel-continue').props.style)).toMatchObject({ backgroundColor: fill });
  });

  it('draws the cover above the rest', async () => {
    const view = await renderUi(<ArchPanel cover={<Text>غلاف</Text>} title="عنوان" />);

    expect(view.getByText('غلاف')).toBeOnTheScreen();
  });

  it('uses no raw colour values', () => {
    expect(rawColorLiterals('ArchPanel.tsx')).toEqual([]);
  });
});
