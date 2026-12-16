import { I18nManager } from 'react-native';

import { themes } from '@/core/theme';
import { v2ToneColors } from '@/shared/ui/v2-tone';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { TabIntroRow } from './TabIntroRow';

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
const hidden = { includeHiddenElements: true } as const;
const copy = {
  ar: { title: 'عنوان تجريبي ١', line: 'سطر تجريبي ١' },
  en: { title: 'FIXTURE title 1', line: 'FIXTURE line 1' },
} as const;

type Props = Partial<React.ComponentProps<typeof TabIntroRow>>;

function row(props: Props = {}, locale: 'ar' | 'en' = 'en') {
  return <TabIntroRow icon={BOOK} line={copy[locale].line} title={copy[locale].title} tone="green" {...props} />;
}

describe('TabIntroRow', () => {
  it('renders the title and the line', async () => {
    const view = await renderUi(row(), { locale: 'en' });

    expect(view.getByText(copy.en.title)).toBeOnTheScreen();
    expect(view.getByText(copy.en.line)).toBeOnTheScreen();
  });

  it('is one text element named by the title and the line, joined by a Latin comma in English', async () => {
    const view = await renderUi(row(), { locale: 'en' });

    const element = view.getByLabelText(`${copy.en.title}, ${copy.en.line}`);
    expect(element.props.accessibilityRole).toBe('text');
    expect(element.props.accessible).toBe(true);
    expect(view.queryByRole('button')).toBeNull();
  });

  it('joins the title and the line with the Arabic comma in Arabic', async () => {
    const view = await renderUi(row({}, 'ar'), { locale: 'ar' });

    expect(view.getByLabelText(`${copy.ar.title}، ${copy.ar.line}`).props.accessibilityRole).toBe('text');
  });

  it('hides its icon square from accessibility', async () => {
    const view = await renderUi(row({ testID: 'tab-intro-row-test' }), { locale: 'en' });

    const square = view.getByTestId('tab-intro-row-test-icon', hidden);
    expect(square.props.accessibilityElementsHidden).toBe(true);
    expect(square.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('draws the icon it is given', async () => {
    const view = await renderUi(row(), { locale: 'en' });

    const symbols = view.getAllByTestId('symbol', hidden);
    expect(JSON.parse(symbols[0]!.props.accessibilityHint as string)).toEqual(BOOK);
  });

  it.each([
    ['green', themes.light.colors.tileGreen, themes.light.colors.tileGreenInk],
    ['rose', themes.light.colors.tileRose, themes.light.colors.tileRoseInk],
  ] as const)('draws the %s tone on a 40 pt square of radius 12', async (tone, tile, ink) => {
    const view = await renderUi(row({ testID: 'tab-intro-row-test', tone }), { locale: 'en' });

    expect(flatStyle(view.getByTestId('tab-intro-row-test-icon', hidden).props.style)).toMatchObject({
      backgroundColor: tile,
      borderRadius: 12,
      height: 40,
      width: 40,
    });
    expect(v2ToneColors(themes.light.colors, tone)).toEqual({ tile, ink });
  });

  it('takes its testID', async () => {
    const view = await renderUi(row({ testID: 'tab-intro-row-test' }), { locale: 'en' });

    expect(view.getByTestId('tab-intro-row-test')).toBeOnTheScreen();
  });

  it.each(locales)('renders in %s with the reading direction', async (locale) => {
    const view = await renderUi(row({}, locale), { locale });

    expect(I18nManager.isRTL).toBe(locale === 'ar');
    expect(view.getByText(copy[locale].title)).toBeOnTheScreen();
    expect(view.getByText(copy[locale].line)).toBeOnTheScreen();
    expect(flatStyle(view.getByLabelText(`${copy[locale].title}${locale === 'ar' ? '، ' : ', '}${copy[locale].line}`).props.style).flexDirection).toBe(
      'row',
    );
  });

  it('uses theme colours only', () => {
    expect(featureComponentLiterals('features/onboarding/components/TabIntroRow.tsx')).toEqual([]);
  });
});
