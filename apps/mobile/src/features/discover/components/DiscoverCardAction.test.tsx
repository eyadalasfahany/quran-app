import { fireEvent, screen } from '@testing-library/react-native';

import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { DiscoverCardAction } from './DiscoverCardAction';

const theme = themes.light;

describe('DiscoverCardAction', () => {
  it.each(locales)('is a button with its label in %s', async (locale) => {
    await renderUi(<DiscoverCardAction label="إخفاء" onPress={() => undefined} tone="muted" />, { locale });

    expect(screen.getByRole('button', { name: 'إخفاء' })).toBeOnTheScreen();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    await renderUi(<DiscoverCardAction label="Hide" onPress={onPress} testID="action" tone="muted" />, { locale: 'en' });

    await fireEvent.press(screen.getByTestId('action'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('labels the button with accessibilityLabel when given, instead of the visible label', async () => {
    await renderUi(
      <DiscoverCardAction accessibilityLabel="View all steps" label="View all" onPress={() => undefined} tone="gold" />,
      { locale: 'en' },
    );

    expect(screen.getByRole('button', { name: 'View all steps' })).toBeOnTheScreen();
  });

  it('draws the muted action in inkMuted and the gold action in gold', async () => {
    await renderUi(<DiscoverCardAction label="Hide" onPress={() => undefined} testID="muted" tone="muted" />, { locale: 'en' });
    expect(flatStyle(screen.getByText('Hide').props.style).color).toBe(theme.colors.inkMuted);

    await renderUi(<DiscoverCardAction label="View all" onPress={() => undefined} testID="gold" tone="gold" />, { locale: 'en' });
    expect(flatStyle(screen.getByText('View all').props.style).color).toBe(theme.colors.gold);
  });

  it('keeps a 44 pt target', async () => {
    await renderUi(<DiscoverCardAction label="Hide" onPress={() => undefined} testID="action" tone="muted" />, { locale: 'en' });

    expect(flatStyle(screen.getByTestId('action').props.style)).toMatchObject({ minHeight: 44 });
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/discover/components/DiscoverCardAction.tsx')).toEqual([]);
  });
});
