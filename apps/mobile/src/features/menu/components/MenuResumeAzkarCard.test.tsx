import { fireEvent, screen } from '@testing-library/react-native';

import { colors } from '@quran/design-tokens';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';

import { MenuResumeAzkarCard } from './MenuResumeAzkarCard';

const ICON = { ios: 'circle.dotted', android: 'scatter_plot' } as const;

describe('MenuResumeAzkarCard', () => {
  it('shows the scope title, its count line and the percent in the ring', async () => {
    await renderUi(
      <MenuResumeAzkarCard caption="تابع الأذكار" icon={ICON} onPress={jest.fn()} preview="١٢ من ٢٤" progress={0.5} testID="card" title="أذكار الصباح" />,
    );

    expect(screen.getByText('أذكار الصباح')).toBeOnTheScreen();
    expect(screen.getByTestId('card-preview')).toHaveTextContent('١٢ من ٢٤');
    expect(screen.getByText('٥٠٪', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('fills the ring to the progress share, in the gold ink', async () => {
    await renderUi(<MenuResumeAzkarCard caption="c" icon={ICON} onPress={jest.fn()} preview="p" progress={0.5} testID="card" title="t" />);

    expect(screen.getByTestId('card-ring-arc', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(flatStyle(screen.getByText('٥٠٪', { includeHiddenElements: true }).props.style).color).toBe(colors.light.gold);
  });

  it('is one button labelled with its caption, title and count', async () => {
    await renderUi(<MenuResumeAzkarCard caption="تابع الأذكار" icon={ICON} onPress={jest.fn()} preview="١٢ من ٢٤" progress={0.5} testID="card" title="أذكار الصباح" />);

    expect(screen.getByRole('button', { name: 'تابع الأذكار، أذكار الصباح، ١٢ من ٢٤' })).toBeOnTheScreen();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    await renderUi(<MenuResumeAzkarCard caption="c" icon={ICON} onPress={onPress} preview="p" progress={0.5} testID="card" title="t" />);

    await fireEvent.press(screen.getByTestId('card'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each(locales)('shows the percent in %s', async (locale) => {
    await renderUi(<MenuResumeAzkarCard caption="c" icon={ICON} onPress={jest.fn()} preview="p" progress={0.5} testID="card" title="t" />, { locale });

    expect(screen.getByText(locale === 'ar' ? '٥٠٪' : '50%', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/menu/components/MenuResumeAzkarCard.tsx')).toEqual([]);
  });
});
