import { fireEvent } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';
import { themes } from '@/core/theme';

import { Button } from './Button';

const colors = themes.light.colors;
const hidden = { includeHiddenElements: true };

describe('Button', () => {
  it('renders a 44 pt secondary pill with a 15 / 600 label and calls onPress', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<Button label="حفظ" onPress={onPress} testID="button" />);
    const button = view.getByRole('button', { name: 'حفظ' });

    expect(flatStyle(view.getByTestId('button').props.style)).toMatchObject({
      backgroundColor: colors.surfaceRaised,
      borderColor: colors.line,
      borderRadius: themes.light.radius.pill,
      minHeight: 44,
      paddingHorizontal: 20,
    });
    expect(flatStyle(view.getByText('حفظ').props.style)).toMatchObject({
      color: colors.brand,
      fontFamily: 'IBMPlexSansArabic-SemiBold',
      fontSize: 15,
    });

    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['primary', colors.brand, colors.onBrand],
    ['ghost', 'transparent', colors.brand],
    ['danger', 'transparent', colors.danger],
  ] as const)('draws the %s variant', async (variant, background, ink) => {
    const view = await renderUi(<Button label="زر" onPress={() => undefined} testID="button" variant={variant} />);

    expect(flatStyle(view.getByTestId('button').props.style).backgroundColor).toBe(background);
    expect(flatStyle(view.getByText('زر').props.style).color).toBe(ink);
  });

  it('reads its own accessibility label when given one, and the visible label otherwise', async () => {
    const view = await renderUi(<Button accessibilityLabel="عرض كل الخطوات" label="عرض الكل" onPress={jest.fn()} />);

    expect(view.getByText('عرض الكل')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'عرض كل الخطوات' })).toBeOnTheScreen();
    expect(view.queryByRole('button', { name: 'عرض الكل' })).toBeNull();
  });

  it('draws the small size at 13 / 600', async () => {
    const view = await renderUi(<Button label="تنزيل" onPress={() => undefined} size="small" testID="button" />);

    expect(flatStyle(view.getByText('تنزيل').props.style)).toMatchObject({
      fontFamily: 'IBMPlexSansArabic-SemiBold',
      fontSize: 13,
    });
    expect(flatStyle(view.getByTestId('button').props.style).paddingHorizontal).toBe(16);
  });

  it('is disabled with a muted label and does not call onPress', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<Button disabled label="حفظ" onPress={onPress} testID="button" variant="primary" />);
    const button = view.getByRole('button', { name: 'حفظ' });

    expect(button).toBeDisabled();
    expect(flatStyle(view.getByTestId('button').props.style).backgroundColor).toBe(colors.fillSecondary);
    expect(flatStyle(view.getByText('حفظ').props.style).color).toBe(colors.inkMuted);
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('stretches to its container when asked', async () => {
    const view = await renderUi(<Button label="زر" onPress={() => undefined} stretch testID="button" />);

    expect(flatStyle(view.getByTestId('button').props.style).alignSelf).toBe('stretch');
    // The label fills the button, so Android never cuts its last word.
    expect(flatStyle(view.getByText('زر').props.style).flexGrow).toBe(1);
  });

  it.each(locales)('mirrors a directional icon in %s', async (locale) => {
    const view = await renderUi(
      <Button
        icon={{ ios: 'chevron.forward', android: 'chevron_right' }}
        label="التالية"
        mirrorIconInRtl
        onPress={() => undefined}
        testID="button"
      />,
      { locale },
    );

    expect(flatStyle(view.getByTestId('button-icon', hidden).props.style).transform).toEqual(
      locale === 'ar' ? [{ scaleX: -1 }] : undefined,
    );
  });

  it('draws the label in the given tone instead of the variant\'s', async () => {
    const view = await renderUi(
      <>
        <Button label="افتراضي" onPress={() => undefined} />
        <Button label="حبر" labelTone="ink" onPress={() => undefined} />
      </>,
    );

    expect(flatStyle(view.getByText('افتراضي').props.style).color).toBe(colors.brand);
    expect(flatStyle(view.getByText('حبر').props.style).color).toBe(colors.ink);
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('Button.tsx')).toEqual([]);
  });

  it('keeps the label on one line that shrinks rather than wrapping', async () => {
    const view = await renderUi(<Button label="احفظ اليوم من جديد" onPress={() => undefined} stretch />);

    expect(view.getByText('احفظ اليوم من جديد').props).toMatchObject({
      adjustsFontSizeToFit: true,
      minimumFontScale: 0.75,
      numberOfLines: 1,
    });
    expect(flatStyle(view.getByText('احفظ اليوم من جديد').props.style)).toMatchObject({ flexShrink: 1 });
  });
});

describe('Button label centring', () => {
  it.each(locales)('centres the label inside the pill in %s, so an empty-state action reads centred', async (locale) => {
    const view = await renderUi(<Button label="تصفح" onPress={jest.fn()} testID="button" variant="primary" />, { locale });

    expect(flatStyle(view.getByText('تصفح').props.style)).toMatchObject({ textAlign: 'center' });
  });
});
