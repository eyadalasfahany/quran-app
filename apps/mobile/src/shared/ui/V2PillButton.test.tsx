import { fireEvent } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';
import { themes } from '@/core/theme';

import { V2PillButton } from './V2PillButton';

const theme = themes.light;

describe('V2PillButton', () => {
  it('renders a brand pill, at least 44 pt tall, with the label and a chevron', async () => {
    const view = await renderUi(<V2PillButton label="متابعة" onPress={() => undefined} testID="pill" />);

    expect(view.getByText('متابعة')).toBeOnTheScreen();
    expect(flatStyle(view.getByTestId('pill').props.style)).toMatchObject({
      backgroundColor: theme.colors.brandSurface,
      borderRadius: 999,
      minHeight: 44,
    });
  });

  it('is a button labelled with its text and calls onPress', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<V2PillButton label="متابعة" onPress={onPress} />);

    await fireEvent.press(view.getByRole('button', { name: 'متابعة' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is a link when given the link role, and still calls onPress', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<V2PillButton accessibilityRole="link" label="FIXTURE open file" onPress={onPress} />);

    await fireEvent.press(view.getByRole('link', { name: 'FIXTURE open file' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('as decorative, draws the same pill with no role and hides it from accessibility', async () => {
    const view = await renderUi(<V2PillButton decorative label="متابعة" onPress={() => undefined} testID="pill" />);

    expect(view.queryByRole('button', { name: 'متابعة' })).toBeNull();
    expect(view.getByText('متابعة', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByTestId('pill', { includeHiddenElements: true }).props.accessibilityRole).toBeUndefined();
    expect(flatStyle(view.getByTestId('pill', { includeHiddenElements: true }).props.style)).toMatchObject({
      backgroundColor: theme.colors.brandSurface,
      borderRadius: 999,
      minHeight: 44,
    });
  });

  it('stretches across its parent at 52 pt with the label centred when fullWidth', async () => {
    const view = await renderUi(<V2PillButton fullWidth label="تم" onPress={() => undefined} testID="pill" />);

    expect(flatStyle(view.getByTestId('pill').props.style)).toMatchObject({
      alignSelf: 'stretch',
      justifyContent: 'center',
      minHeight: 52,
    });
  });

  it('when disabled, takes no press, is marked disabled and is drawn at half opacity', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<V2PillButton disabled label="متابعة" onPress={onPress} testID="pill" />);

    expect(view.getByRole('button', { name: 'متابعة' }).props.accessibilityState).toEqual({ disabled: true });
    expect(flatStyle(view.getByTestId('pill').props.style).opacity).toBe(0.5);
    await fireEvent.press(view.getByRole('button', { name: 'متابعة' }));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('is enabled by default', async () => {
    const view = await renderUi(<V2PillButton label="متابعة" onPress={() => undefined} testID="pill" />);

    expect(view.getByRole('button', { name: 'متابعة' }).props.accessibilityState).toEqual({ disabled: false });
    expect(flatStyle(view.getByTestId('pill').props.style).opacity).toBeUndefined();
  });

  it('keeps the pill its content width by default', async () => {
    const view = await renderUi(<V2PillButton label="متابعة" onPress={() => undefined} testID="pill" />);

    expect(flatStyle(view.getByTestId('pill').props.style).alignSelf).toBe('flex-start');
  });

  it('keeps its chevron when it opens a list', async () => {
    const view = await renderUi(<V2PillButton chevron="down" label="السورة والآية" onPress={() => undefined} testID="pill" />);

    expect(view.getByTestId('pill-chevron', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('draws the chevron by default and leaves it off when chevron is false', async () => {
    const withChevron = await renderUi(<V2PillButton label="متابعة" onPress={() => undefined} testID="pill" />);
    expect(withChevron.getByTestId('pill-chevron', { includeHiddenElements: true })).toBeOnTheScreen();

    const withoutChevron = await renderUi(
      <V2PillButton chevron={false} label="متابعة" onPress={() => undefined} testID="pill" />,
    );
    expect(withoutChevron.queryByTestId('pill-chevron', { includeHiddenElements: true })).toBeNull();
  });

  it.each(locales)('renders under %s', async (locale) => {
    const view = await renderUi(<V2PillButton label="Continue" onPress={() => undefined} />, { locale });

    expect(view.getByRole('button', { name: 'Continue' })).toBeOnTheScreen();
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('V2PillButton.tsx')).toEqual([]);
  });
  it('draws the gold tone with dark-green ink in dark (Index v2)', async () => {
    const view = await renderUi(<V2PillButton label="أكمل القراءة" onPress={jest.fn()} testID="pill" tone="gold" />, { theme: 'dark' });

    expect(flatStyle(view.getByTestId('pill').props.style)).toMatchObject({ backgroundColor: themes.dark.colors.goldInk });
    expect(flatStyle(view.getByText('أكمل القراءة').props.style)).toMatchObject({ color: themes.dark.colors.iconTileEnd });
  });
  it('draws the plain tone on the raised surface with ink text and a hairline', async () => {
    const view = await renderUi(<V2PillButton label="السابق" onPress={jest.fn()} testID="pill" tone="plain" />);

    expect(flatStyle(view.getByTestId('pill').props.style)).toMatchObject({ backgroundColor: themes.light.colors.surfaceRaised, borderColor: themes.light.colors.line });
    expect(flatStyle(view.getByText('السابق').props.style)).toMatchObject({ color: themes.light.colors.ink });
  });

  it('keeps the label on one line that shrinks rather than wrapping', async () => {
    const view = await renderUi(<V2PillButton fullWidth label="احفظ اليوم بداية لحولي" onPress={() => undefined} />);

    expect(view.getByText('احفظ اليوم بداية لحولي').props).toMatchObject({
      adjustsFontSizeToFit: true,
      minimumFontScale: 0.75,
      numberOfLines: 1,
    });
    expect(flatStyle(view.getByText('احفظ اليوم بداية لحولي').props.style)).toMatchObject({ flexShrink: 1 });
  });

  it('reads its own spoken label when given, and shows the short one', async () => {
    const view = await renderUi(<V2PillButton accessibilityLabel="Continue the list, 3 of 5" label="Continue" onPress={jest.fn()} />, { locale: 'en' });

    expect(view.getByRole('button', { name: 'Continue the list, 3 of 5' })).toBeOnTheScreen();
    expect(view.getByText('Continue')).toBeOnTheScreen();
  });
});
