import { act, screen } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { themes } from '@/core/theme';

import { Chip } from './Chip';

const light = themes.light.colors;
const dark = themes.dark.colors;

describe('Chip variants', () => {
  it.each(locales)('keeps the default tinted md look for existing callers (%s)', async (locale) => {
    await renderUi(<Chip label="الكل" onPress={() => undefined} selected={false} />, { locale });
    const chip = screen.getByRole('button', { name: 'الكل' });
    expect(flatStyle(chip.props.style)).toMatchObject({ backgroundColor: light.chip, borderColor: light.chip });
  });

  it('draws an outlined chip on the card with a card stroke and ink text when unselected', async () => {
    await renderUi(<Chip label="الصفحات" onPress={() => undefined} role="radio" selected={false} variant="outlined" />);
    const chip = screen.getByRole('radio', { name: 'الصفحات' });

    expect(flatStyle(chip.props.style)).toMatchObject({
      backgroundColor: light.surfaceRaised,
      borderColor: light.cardStroke,
      borderWidth: 1,
    });
    expect(flatStyle(screen.getByText('الصفحات').props.style)).toMatchObject({ color: light.ink });
  });

  it('draws a selected outlined chip brand-filled with onBrand text at weight 600', async () => {
    await renderUi(<Chip label="الصفحات" onPress={() => undefined} role="radio" selected variant="outlined" />);
    // Weight is a font family in this app (UiText), so the selected chip is compared by family with the unselected one.
    const { unmount: unmountOther } = await renderUi(<Chip label="غيره" onPress={() => undefined} role="radio" selected={false} variant="outlined" />);
    const unselectedFamily = flatStyle(screen.getByText('غيره').props.style).fontFamily;
    await act(async () => {
      unmountOther();
    });
    await renderUi(<Chip label="الصفحات" onPress={() => undefined} role="radio" selected variant="outlined" />);
    const chip = screen.getByRole('radio', { name: 'الصفحات' });

    expect(chip.props.accessibilityState).toMatchObject({ checked: true });
    expect(flatStyle(chip.props.style)).toMatchObject({ backgroundColor: light.brand, borderColor: light.brand });
    expect(flatStyle(screen.getByText('الصفحات').props.style)).toMatchObject({ color: light.onBrand });
    expect(flatStyle(screen.getByText('الصفحات').props.style).fontFamily).not.toBe(unselectedFamily);
  });

  it('draws the edge style with a brand border and brand text when selected, and muted text otherwise', async () => {
    const { unmount } = await renderUi(
      <Chip label="العلامات" onPress={() => undefined} role="radio" selected selectedStyle="edge" variant="outlined" />,
    );
    expect(flatStyle(screen.getByRole('radio', { name: 'العلامات' }).props.style)).toMatchObject({
      backgroundColor: light.surfaceRaised,
      borderColor: light.brand,
    });
    expect(flatStyle(screen.getByText('العلامات').props.style)).toMatchObject({ color: light.brand });
    await act(async () => {
      unmount();
    });

    await renderUi(<Chip label="الحديث" onPress={() => undefined} role="radio" selected={false} selectedStyle="edge" variant="outlined" />);
    expect(flatStyle(screen.getByRole('radio', { name: 'الحديث' }).props.style)).toMatchObject({ borderColor: light.cardStroke });
    expect(flatStyle(screen.getByText('الحديث').props.style)).toMatchObject({ color: light.inkMuted });
  });

  it('gives the sm size a 44 pt touch area around a 13 pt pill with 7/14 padding', async () => {
    const view = await renderUi(<Chip label="الصفحات" onPress={() => undefined} role="radio" selected={false} size="sm" testID="metric" variant="outlined" />);
    const area = view.getByTestId('metric-area');

    expect(flatStyle(area.props.style)).toMatchObject({ minHeight: 44 });
    expect(flatStyle(view.getByTestId('metric').props.style)).toMatchObject({ paddingVertical: 7, paddingHorizontal: 14 });
    expect(flatStyle(screen.getByText('الصفحات').props.style)).toMatchObject({ fontSize: 13 });
  });

  it('is a tab with a selected state', async () => {
    await renderUi(<Chip label="لوحتي" onPress={() => undefined} role="tab" selected variant="outlined" />);
    expect(screen.getByRole('tab', { name: 'لوحتي' }).props.accessibilityState).toMatchObject({ selected: true });
  });

  it.each(['light', 'dark'] as const)('gives the selected chip a different fill and border from the unselected one and its container (%s)', async (theme) => {
    const colors = theme === 'dark' ? dark : light;
    const { unmount } = await renderUi(<Chip label="أ" onPress={() => undefined} role="tab" selected variant="outlined" />, { theme });
    const selectedStyle = flatStyle(screen.getByRole('tab', { name: 'أ' }).props.style);
    await act(async () => {
      unmount();
    });

    await renderUi(<Chip label="ب" onPress={() => undefined} role="tab" selected={false} variant="outlined" />, { theme });
    const unselectedStyle = flatStyle(screen.getByRole('tab', { name: 'ب' }).props.style);

    expect(selectedStyle.backgroundColor).not.toBe(unselectedStyle.backgroundColor);
    expect(selectedStyle.backgroundColor).not.toBe(colors.surfaceRaised);
    expect(selectedStyle.backgroundColor).toBe(colors.brand);
    expect(selectedStyle.borderColor).not.toBe(unselectedStyle.borderColor);
  });

  it('keeps the selected edge chip distinct from its card in dark mode', async () => {
    await renderUi(<Chip label="القرآن" onPress={() => undefined} role="radio" selected selectedStyle="edge" variant="outlined" />, { theme: 'dark' });
    const style = flatStyle(screen.getByRole('radio', { name: 'القرآن' }).props.style);
    expect(style.borderColor).toBe(dark.brand);
    expect(style.borderColor).not.toBe(dark.surfaceRaised);
    expect(flatStyle(screen.getByText('القرآن').props.style).color).toBe(dark.brand);
  });
});
