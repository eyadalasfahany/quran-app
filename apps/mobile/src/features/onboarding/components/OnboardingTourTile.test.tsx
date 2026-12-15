import { screen } from '@testing-library/react-native';

import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { OnboardingTourTile } from './OnboardingTourTile';

const quran = { ios: 'book', android: 'menu_book' } as const;
const theme = themes.light;

// The row's first child is its icon square.
type Node = { children: unknown[]; props: Record<string, unknown> };
function iconSquare(row: Node) {
  return row.children[0] as { props: { style?: unknown; accessibilityElementsHidden?: boolean } };
}

describe('OnboardingTourTile', () => {
  it.each(locales)('is one list item labelled with its name and line in %s', async (locale) => {
    await renderUi(<OnboardingTourTile icon={quran} line="المصحف والقراءة" name="القرآن الكريم" tone="green" />, { locale });

    const item = screen.getByRole('listitem');
    expect(item.props.accessibilityLabel).toBe(`القرآن الكريم${locale === 'ar' ? '، ' : ', '}المصحف والقراءة`);
    expect(item.props.accessible).toBe(true);
  });

  it('shows the name and the line as text', async () => {
    await renderUi(<OnboardingTourTile icon={quran} line="One line" name="Name" tone="gold" />, { locale: 'en' });

    expect(screen.getByText('Name')).toBeOnTheScreen();
    expect(screen.getByText('One line')).toBeOnTheScreen();
  });

  it.each([
    ['green', theme.colors.tileGreen],
    ['gold', theme.colors.tileGold],
    ['blue', theme.colors.tileBlue],
    ['rose', theme.colors.tileRose],
    ['neutral', theme.colors.tileNeutral],
  ] as const)('draws the %s tone square', async (tone, tile) => {
    const view = await renderUi(<OnboardingTourTile icon={quran} line="l" name="n" tone={tone} testID="row" />, {
      locale: 'en',
    });

    expect(flatStyle(iconSquare(view.getByTestId('row')).props.style)).toMatchObject({
      backgroundColor: tile,
      height: 40,
      width: 40,
    });
  });

  it('hides the icon square from screen readers', async () => {
    const view = await renderUi(<OnboardingTourTile icon={quran} line="l" name="n" tone="blue" testID="row" />, {
      locale: 'en',
    });

    expect(iconSquare(view.getByTestId('row')).props.accessibilityElementsHidden).toBe(true);
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/onboarding/components/OnboardingTourTile.tsx')).toEqual([]);
  });
});
