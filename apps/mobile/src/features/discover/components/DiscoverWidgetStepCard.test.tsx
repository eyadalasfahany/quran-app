import { screen } from '@testing-library/react-native';

import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { DiscoverWidgetStepCard } from './DiscoverWidgetStepCard';

const theme = themes.light;
// The number circles are decorative, so they are hidden from screen readers.
const hidden = { includeHiddenElements: true };

describe('DiscoverWidgetStepCard', () => {
  it.each(locales)('shows its platform as a header and each step in %s', async (locale) => {
    await renderUi(<DiscoverWidgetStepCard steps={['first step', 'second step']} testID="card" title="iPhone" />, {
      locale,
    });

    expect(screen.getByRole('header', { name: 'iPhone' })).toBeOnTheScreen();
    expect(screen.getByText('first step')).toBeOnTheScreen();
    expect(screen.getByText('second step')).toBeOnTheScreen();
  });

  it('numbers the steps from 1 in Arabic digits in Arabic', async () => {
    await renderUi(<DiscoverWidgetStepCard steps={['a', 'b', 'c']} title="t" />, { locale: 'ar' });

    expect(screen.getByText('١', hidden)).toBeOnTheScreen();
    expect(screen.getByText('٢', hidden)).toBeOnTheScreen();
    expect(screen.getByText('٣', hidden)).toBeOnTheScreen();
  });

  it('numbers the steps from 1 in Western digits in English', async () => {
    await renderUi(<DiscoverWidgetStepCard steps={['a', 'b']} title="t" />, { locale: 'en' });

    expect(screen.getByText('1', hidden)).toBeOnTheScreen();
    expect(screen.getByText('2', hidden)).toBeOnTheScreen();
  });

  it('draws each number on a 26 pt gold circle, hidden from screen readers', async () => {
    await renderUi(<DiscoverWidgetStepCard steps={['a']} testID="card" title="t" />, { locale: 'en' });
    const number = screen.getByText('1', { includeHiddenElements: true });
    const circle = screen.getByTestId('card-number-1', { includeHiddenElements: true });

    expect(circle.props.accessibilityElementsHidden).toBe(true);
    expect(flatStyle(circle.props.style)).toMatchObject({
      backgroundColor: theme.colors.tileGold,
      height: 26,
      width: 26,
    });
    expect(flatStyle(number.props.style).color).toBe(theme.colors.tileGoldInk);
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/discover/components/DiscoverWidgetStepCard.tsx')).toEqual([]);
  });
});
