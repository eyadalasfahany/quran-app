import { fireEvent } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';

import { V2Tile } from './V2Tile';

const chevron = { ios: 'chevron.right', android: 'chevron_right' } as const;

describe('V2Tile', () => {
  it('renders the title, the subtitle and the icon tile', async () => {
    const view = await renderUi(
      <V2Tile icon={chevron} onPress={() => undefined} subtitle="ختمة" title="القرآن" />,
    );

    expect(view.getByText('القرآن')).toBeOnTheScreen();
    expect(view.getByText('ختمة')).toBeOnTheScreen();
    expect(view.getByTestId('v2-icon-tile', { includeHiddenElements: true })).toBeTruthy();
  });

  it('shows only the title, labelled by it, when there is no subtitle', async () => {
    const view = await renderUi(<V2Tile icon={chevron} onPress={() => undefined} title="السيرة" />);

    expect(view.getByRole('button', { name: 'السيرة' })).toBeOnTheScreen();
    expect(view.getAllByText(/./).map((node) => node.props.children)).toEqual(['السيرة']);
  });

  it('is a button labelled with the title and subtitle, radius 20 and at least 68 pt tall', async () => {
    const view = await renderUi(
      <V2Tile icon={chevron} onPress={() => undefined} subtitle="ختمة" testID="tile" title="القرآن" />,
    );
    const tile = view.getByRole('button', { name: 'القرآن، ختمة' });

    expect(tile).toBeOnTheScreen();
    expect(flatStyle(view.getByTestId('tile').props.style)).toMatchObject({
      alignSelf: 'stretch',
      borderRadius: 20,
      flex: 1,
      minHeight: 68,
    });
  });

  it('keeps the title and subtitle on one line', async () => {
    const view = await renderUi(
      <V2Tile icon={chevron} onPress={() => undefined} subtitle="موضوعات محفوظة" testID="tile" title="المحفوظات" />,
    );

    expect(view.getByText('المحفوظات')).toBeOnTheScreen();
    expect(view.getByText('المحفوظات').props.numberOfLines).toBe(1);
    expect(view.getByText('موضوعات محفوظة').props.numberOfLines).toBe(1);
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<V2Tile icon={chevron} onPress={onPress} subtitle="ختمة" title="القرآن" />);

    await fireEvent.press(view.getByRole('button', { name: 'القرآن، ختمة' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each(locales)('renders under %s', async (locale) => {
    const view = await renderUi(
      <V2Tile icon={chevron} onPress={() => undefined} subtitle="Subtitle" title="Title" />,
      { locale },
    );

    expect(view.getByText('Title')).toBeOnTheScreen();
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('V2Tile.tsx')).toEqual([]);
  });
});
