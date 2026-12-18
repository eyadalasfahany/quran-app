import { fireEvent } from '@testing-library/react-native';

import { themes } from '@/core/theme';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { SibhaTargetChip } from './SibhaTargetChip';

describe('SibhaTargetChip', () => {
  it('shows its label as a radio that is checked when selected', async () => {
    const view = await renderUi(<SibhaTargetChip label="١٠٠" onPress={jest.fn()} selected />);

    const chip = view.getByRole('radio', { name: '١٠٠' });
    expect(chip.props.accessibilityState).toEqual({ checked: true });
  });

  it('is unchecked when not selected', async () => {
    const view = await renderUi(<SibhaTargetChip label="٣٣" onPress={jest.fn()} selected={false} />);

    expect(view.getByRole('radio', { name: '٣٣' }).props.accessibilityState).toEqual({ checked: false });
  });

  it('selected: a soft green pill, green ink and semibold; unselected: clear, muted and medium', async () => {
    const selected = await renderUi(<SibhaTargetChip label="١٠٠" onPress={jest.fn()} selected />);
    const unselected = await renderUi(<SibhaTargetChip label="٣٣" onPress={jest.fn()} selected={false} />);

    const on = flatStyle(selected.getByRole('radio', { name: '١٠٠' }).props.style);
    expect(on.backgroundColor).toBe(themes.light.colors.tileGreen);
    expect(on.borderColor).toBe('transparent');
    expect(on.boxShadow).toBeUndefined();
    expect(on.borderWidth).toBe(1);
    expect(flatStyle(selected.getByText('١٠٠').props.style)).toMatchObject({ color: themes.light.colors.tileGreenInk, fontSize: 15, fontFamily: 'IBMPlexSansArabic-SemiBold' });

    const off = flatStyle(unselected.getByRole('radio', { name: '٣٣' }).props.style);
    expect(off.backgroundColor).toBe('transparent');
    expect(off.borderColor).toBe('transparent');
    expect(flatStyle(unselected.getByText('٣٣').props.style)).toMatchObject({ color: themes.light.colors.inkMuted, fontSize: 15, fontFamily: 'IBMPlexSansArabic-Medium' });
  });

  it('selected in dark: the dark soft green pill in green ink', async () => {
    const view = await renderUi(<SibhaTargetChip label="١٠٠" onPress={jest.fn()} selected />, { theme: 'dark' });

    const on = flatStyle(view.getByRole('radio', { name: '١٠٠' }).props.style);
    expect(on.backgroundColor).toBe(themes.dark.colors.tileGreen);
    expect(on.borderColor).toBe('transparent');
    expect(flatStyle(view.getByText('١٠٠').props.style)).toMatchObject({ color: themes.dark.colors.tileGreenInk });
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<SibhaTargetChip label="٩٩" onPress={onPress} selected={false} />);

    await fireEvent.press(view.getByRole('radio', { name: '٩٩' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('renders in English', async () => {
    const view = await renderUi(<SibhaTargetChip label="Custom" onPress={jest.fn()} selected />, { locale: 'en' });

    expect(view.getByRole('radio', { name: 'Custom' })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/sibha/components/SibhaTargetChip.tsx')).toEqual([]);
  });
});
