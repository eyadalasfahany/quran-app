import { Text } from 'react-native';
import { fireEvent } from '@testing-library/react-native';

import { flatStyle, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';
import { themes } from '@/core/theme';

import { V2ListRow } from './V2ListRow';

const theme = themes.light;
const book = { ios: 'book.fill', android: 'menu_book' } as const;
const hidden = { includeHiddenElements: true };

describe('V2ListRow', () => {
  it('draws `leading` in place of the icon and speaks its status after the title', async () => {
    const view = await renderUi(
      <V2ListRow leading={<Text>mark</Text>} onPress={() => undefined} status="صحيحة" subtitle="التفسير" title="السؤال" />,
    );

    expect(view.getByText('mark')).toBeTruthy();
    expect(view.getByRole('button', { name: 'السؤال، صحيحة، التفسير' })).toBeTruthy();
  });

  it('is a button of at least 56 pt with the title and subtitle, labelled as «title، subtitle»', async () => {
    const view = await renderUi(
      <V2ListRow icon={book} onPress={() => undefined} subtitle="٣٠ جزءًا" testID="row" title="المصحف" tone="green" />,
    );

    expect(view.getByText('المصحف')).toBeOnTheScreen();
    expect(view.getByText('٣٠ جزءًا')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'المصحف، ٣٠ جزءًا' })).toBeOnTheScreen();
    expect(flatStyle(view.getByTestId('row').props.style).minHeight).toBe(56);
  });

  it('draws the icon square in the tone tile colour, 40 pt with radius 12', async () => {
    const view = await renderUi(
      <V2ListRow icon={book} onPress={() => undefined} testID="row" title="المصحف" tone="rose" />,
    );

    expect(flatStyle(view.getByTestId('row-icon', hidden).props.style)).toMatchObject({
      backgroundColor: theme.colors.tileRose,
      borderRadius: 12,
      height: 40,
      width: 40,
    });
  });

  it('draws a frame svg icon at 20 pt in the tone ink', async () => {
    const xml = '<svg viewBox="0 0 24 24"><path d="M4 7h16" stroke="currentColor"/></svg>';
    const view = await renderUi(<V2ListRow icon={{ xml }} onPress={() => undefined} testID="row" title="الإعدادات" tone="green" />);

    const svg = view.getByTestId('row-icon', hidden).props.children;
    expect(svg.props).toMatchObject({ height: 20, width: 20, xml });
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<V2ListRow icon={book} onPress={onPress} title="المصحف" tone="blue" />);

    await fireEvent.press(view.getByRole('button', { name: 'المصحف' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows trailing content in the row', async () => {
    const view = await renderUi(
      <V2ListRow icon={book} onPress={() => undefined} title="المصحف" tone="gold" trailing={<Text>جديد</Text>} />,
    );

    expect(view.getByText('جديد')).toBeOnTheScreen();
  });

  // The label joins title and subtitle with the locale's comma: «،» in Arabic, «,» in English.
  it.each([
    ['ar', 'Title، Sub'],
    ['en', 'Title, Sub'],
  ] as const)('renders under %s', async (locale, name) => {
    const view = await renderUi(
      <V2ListRow icon={book} onPress={() => undefined} subtitle="Sub" title="Title" tone="neutral" />,
      { locale },
    );

    expect(view.getByRole('button', { name })).toBeOnTheScreen();
  });

  it('is a radio with a check mark, and no chevron, when it is one choice of several', async () => {
    const view = await renderUi(
      <>
        <V2ListRow checked onPress={() => undefined} testID="on" title="الكل" />
        <V2ListRow checked={false} onPress={() => undefined} testID="off" title="الحديث" />
      </>,
    );
    expect(view.getByRole('radio', { name: 'الكل' }).props.accessibilityState).toEqual({ checked: true });
    expect(view.getByTestId('on-check', { includeHiddenElements: true })).toBeTruthy();
    expect(view.queryByTestId('off-check', { includeHiddenElements: true })).toBeNull();
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('V2ListRow.tsx')).toEqual([]);
  });
});
