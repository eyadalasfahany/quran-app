import { screen } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { press } from '../../../jest/azkar-ui-fixtures';
import { rawColorLiterals } from '../../../jest/ui-source';
import { themes } from '@/core/theme';

import { TextSizeButton } from './TextSizeButton';

const TEST_ID = 'text-size-button';

describe('TextSizeButton', () => {
  it.each(locales)('draws the Aa glyph and the label in %s', async (locale) => {
    await renderUi(<TextSizeButton onPress={jest.fn()} open={false} testID={TEST_ID} />, { locale });
    expect(screen.getByTestId(TEST_ID)).toHaveTextContent('Aa');
    expect(screen.getByRole('button', { name: locale === 'ar' ? 'حجم النص' : 'Text size' })).toBeOnTheScreen();
  });

  it('is a 44 point plain target', async () => {
    await renderUi(<TextSizeButton onPress={jest.fn()} open={false} testID={TEST_ID} />);
    expect(flatStyle(screen.getByTestId(TEST_ID).props.style)).toMatchObject({ minHeight: 44, minWidth: 44 });
  });

  it('is read as expanded only while the control is open', async () => {
    const { unmount } = await renderUi(<TextSizeButton onPress={jest.fn()} open={false} testID={TEST_ID} />);
    expect(screen.getByRole('button', { name: 'حجم النص', expanded: false })).toBeOnTheScreen();
    await unmount();
    await renderUi(<TextSizeButton onPress={jest.fn()} open testID={TEST_ID} />);
    expect(screen.getByRole('button', { name: 'حجم النص', expanded: true })).toBeOnTheScreen();
  });

  it('draws the glyph in the brand colour while open and muted when closed', async () => {
    const { unmount } = await renderUi(<TextSizeButton onPress={jest.fn()} open={false} testID={TEST_ID} />);
    expect(flatStyle(screen.getByText('Aa').props.style).color).toBe(themes.light.colors.inkMuted);
    await unmount();
    await renderUi(<TextSizeButton onPress={jest.fn()} open testID={TEST_ID} />);
    expect(flatStyle(screen.getByText('Aa').props.style).color).toBe(themes.light.colors.brand);
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    await renderUi(<TextSizeButton onPress={onPress} open={false} testID={TEST_ID} />);
    await press(screen.getByRole('button', { name: 'حجم النص' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('has no raw colour literal', () => {
    expect(rawColorLiterals('TextSizeButton.tsx')).toEqual([]);
  });
});
