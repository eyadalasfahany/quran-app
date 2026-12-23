// The AI circle beside the floating tab bar (ADR 0106, 0141).
import { fireEvent } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import type { ComponentProps } from 'react';
import { Platform } from 'react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';
import { themes } from '@/core/theme';

import { FloatingTabAccessory } from './FloatingTabAccessory';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
}));

// The icon's SymbolView, reduced to a View that exposes the names and tint the circle passes it.
jest.mock('expo-symbols', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View: NativeView } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    SymbolView: ({ name, tintColor }: { name: unknown; tintColor?: string }) =>
      createElement(NativeView, { name, tintColor, testID: 'acc-symbol' } as ComponentProps<typeof NativeView>),
  };
});

const ICON = { ios: 'sparkles', android: 'auto_awesome', androidFilled: true } as const;
const names = {
  ar: { accessible: 'اسأل AI في الفقه', visible: 'اسأل AI' },
  en: { accessible: 'Ask AI about fiqh', visible: 'Ask AI' },
} as const;
// Icons are hidden from screen readers, so queries have to opt in to see them.
const hidden = { includeHiddenElements: true };

function circle(locale: 'ar' | 'en', extra: Partial<ComponentProps<typeof FloatingTabAccessory>> = {}) {
  return (
    <FloatingTabAccessory
      icon={ICON}
      label={names[locale].accessible}
      testID="acc"
      text={names[locale].visible}
      {...extra}
    />
  );
}

describe('FloatingTabAccessory', () => {
  it.each(locales)('is a labelled tab that shows its visible text, in %s', async (locale) => {
    const view = await renderUi(circle(locale), { locale });

    expect(view.getByRole('tab', { name: names[locale].accessible })).toBe(view.getByTestId('acc'));
    expect(view.getByText(names[locale].visible)).toBeOnTheScreen();
    expect(view.getByTestId('acc').props.accessibilityLabel).toBe(names[locale].accessible);
  });

  it('keeps the label on one line, shrinking it a little instead of wrapping', async () => {
    const view = await renderUi(circle('en'), { locale: 'en' });

    const text = view.getByText('Ask AI');
    expect(text.props.numberOfLines).toBe(1);
    expect(text.props.adjustsFontSizeToFit).toBe(true);
  });

  it('is a 64 pt circle, and its press target is the same size', async () => {
    const view = await renderUi(circle('en'), { locale: 'en' });

    expect(flatStyle(view.getByTestId('acc').props.style)).toMatchObject({ borderRadius: 32, height: 64, width: 64 });
  });

  it('is a solid brand circle with a soft shadow, not glass', async () => {
    const view = await renderUi(circle('en'), { locale: 'en' });
    const { colors, shadows } = themes.light;

    expect(flatStyle(view.getByTestId('acc').props.style)).toMatchObject({
      backgroundColor: colors.brandSurface,
      boxShadow: shadows.glass,
    });
  });

  it('has a 1 pt gold ring when idle and a 2 pt ring when its tab is open', async () => {
    const idle = await renderUi(circle('en'), { locale: 'en' });
    const open = await renderUi(circle('en', { isFocused: true }), { locale: 'en' });

    expect(flatStyle(idle.getByTestId('acc').props.style)).toMatchObject({
      borderColor: themes.light.colors.goldOnBrandSurface,
      borderWidth: 1,
    });
    expect(flatStyle(open.getByTestId('acc').props.style)).toMatchObject({
      borderColor: themes.light.colors.goldOnBrandSurface,
      borderWidth: 2,
    });
  });

  it('reports the selected state, and not otherwise', async () => {
    const idle = await renderUi(circle('en'), { locale: 'en' });
    const open = await renderUi(circle('en', { isFocused: true }), { locale: 'en' });

    expect(idle.getByTestId('acc').props.accessibilityState).toEqual({ selected: false });
    expect(open.getByTestId('acc').props.accessibilityState).toEqual({ selected: true });
  });

  it('draws the sparkles in gold on the brand circle, at the bar icon size', async () => {
    const view = await renderUi(circle('en'), { locale: 'en' });

    expect(view.getByTestId('acc-symbol', hidden).props.tintColor).toBe(themes.light.colors.goldOnBrandSurface);
    expect(view.getByTestId('acc-symbol', hidden).props.name).toEqual(ICON);
  });

  it('keeps the label in the on-brand ink, not the muted or brand ink of the bar', async () => {
    const view = await renderUi(circle('en'), { locale: 'en' });

    expect(flatStyle(view.getByText('Ask AI').props.style).color).toBe(themes.light.colors.onBrandSurface);
  });

  it('draws the gold icon and the ring in the dark theme too', async () => {
    const view = await renderUi(circle('en'), { locale: 'en', theme: 'dark' });

    expect(flatStyle(view.getByTestId('acc').props.style).backgroundColor).toBe(themes.dark.colors.brandSurface);
    expect(view.getByTestId('acc-symbol', hidden).props.tintColor).toBe(themes.dark.colors.goldOnBrandSurface);
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    const view = await renderUi(circle('en', { onPress }), { locale: 'en' });

    fireEvent.press(view.getByRole('tab', { name: names.en.accessible }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  describe('selection haptic', () => {
    const original = Platform.OS;

    beforeEach(() => {
      jest.mocked(Haptics.selectionAsync).mockClear();
      Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'ios' });
    });

    afterEach(() => {
      Object.defineProperty(Platform, 'OS', { configurable: true, get: () => original });
    });

    it('plays a selection tick on iOS when an unopened tab is pressed', async () => {
      const view = await renderUi(circle('en', { onPress: jest.fn() }), { locale: 'en' });

      fireEvent.press(view.getByRole('tab', { name: names.en.accessible }));

      expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    });

    it('stays silent when the open tab is pressed again, but still passes the press on', async () => {
      const onPress = jest.fn();
      const view = await renderUi(circle('en', { isFocused: true, onPress }), { locale: 'en' });

      fireEvent.press(view.getByRole('tab', { name: names.en.accessible }));

      expect(Haptics.selectionAsync).not.toHaveBeenCalled();
      expect(onPress).toHaveBeenCalledTimes(1);
    });
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('FloatingTabAccessory.tsx')).toEqual([]);
  });
});
