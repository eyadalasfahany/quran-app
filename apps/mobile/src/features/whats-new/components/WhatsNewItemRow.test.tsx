import { fireEvent } from '@testing-library/react-native';
import { I18nManager } from 'react-native';

import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { ITEM_ICON_CIRCLE, WhatsNewItemRow } from './WhatsNewItemRow';

// Draws each symbol as a plain view carrying its names, so the test can read which icon is shown.
jest.mock('expo-symbols', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View: NativeView } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    SymbolView: ({ name }: { name: unknown }) =>
      createElement(NativeView, { accessibilityHint: JSON.stringify(name), testID: 'symbol' }),
  };
});

const BOOK = { ios: 'book', android: 'menu_book' } as const;
const copy = {
  ar: { title: 'عنصر تجريبي ١', body: 'سطر تجريبي ١' },
  en: { title: 'FIXTURE item 1', body: 'FIXTURE line 1' },
} as const;

type Props = Partial<React.ComponentProps<typeof WhatsNewItemRow>>;

function row(props: Props = {}, locale: 'ar' | 'en' = 'en') {
  return <WhatsNewItemRow body={copy[locale].body} icon={BOOK} title={copy[locale].title} {...props} />;
}

describe('WhatsNewItemRow', () => {
  it('renders the icon in a brand circle, the title and the line', async () => {
    const view = await renderUi(row(), { locale: 'en' });

    expect(view.getByText(copy.en.title)).toBeOnTheScreen();
    // The dialog scrolls, so the note is never cut.
    expect(view.getByText(copy.en.body).props.numberOfLines).toBeUndefined();
    const circle = flatStyle(view.getByTestId('whats-new-item-icon', { includeHiddenElements: true }).props.style);
    expect(circle.backgroundColor).toBe(themes.light.colors.brandSurface);
    expect(circle.width).toBe(ITEM_ICON_CIRCLE);
    const symbols = view.getAllByTestId('symbol', { includeHiddenElements: true });
    expect(JSON.parse(symbols[0]!.props.accessibilityHint as string)).toEqual(BOOK);
  });

  it('is a button with a chevron when it opens something', async () => {
    const onPress = jest.fn();
    const view = await renderUi(row({ onPress }), { locale: 'en' });

    const button = view.getByRole('button', { name: `${copy.en.title}, ${copy.en.body}` });
    expect(flatStyle(button.props.style).minHeight).toBeGreaterThanOrEqual(44);
    expect(view.getByTestId('whats-new-item-chevron', { includeHiddenElements: true })).toBeOnTheScreen();
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is plain text with no chevron when it opens nothing', async () => {
    const view = await renderUi(row(), { locale: 'en' });

    expect(view.queryByRole('button')).toBeNull();
    expect(view.queryByTestId('whats-new-item-chevron', { includeHiddenElements: true })).toBeNull();
    expect(view.getByLabelText(`${copy.en.title}, ${copy.en.body}`)).toBeOnTheScreen();
  });

  it('draws a hairline under the row only when asked', async () => {
    const plain = await renderUi(row(), { locale: 'en' });
    expect(flatStyle(plain.getByTestId('whats-new-item').props.style).borderBottomWidth).toBe(0);
    await plain.unmount();

    const separated = await renderUi(row({ separator: true }), { locale: 'en' });
    expect(flatStyle(separated.getByTestId('whats-new-item').props.style).borderBottomWidth).toBeGreaterThan(0);
  });

  it.each(locales)('in %s mirrors the chevron with the reading direction', async (locale) => {
    const view = await renderUi(row({ onPress: () => undefined }, locale), { locale });

    expect(I18nManager.isRTL).toBe(locale === 'ar');
    expect(view.getByText(copy[locale].title)).toBeOnTheScreen();
    const chevron = flatStyle(view.getByTestId('whats-new-item-chevron', { includeHiddenElements: true }).props.style);
    expect(chevron.transform).toEqual(locale === 'ar' ? [{ scaleX: -1 }] : undefined);
  });

  it('uses theme colours only', () => {
    expect(featureComponentLiterals('features/whats-new/components/WhatsNewItemRow.tsx')).toEqual([]);
  });
});
