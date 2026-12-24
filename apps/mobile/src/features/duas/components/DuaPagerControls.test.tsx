import { screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { press } from '../../../../jest/azkar-ui-fixtures';
import { renderUi } from '../../../../jest/render-ui';
import type { DuaPager } from '../data/category-pager';
import { DuaPagerControls } from './DuaPagerControls';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 20, left: 0, right: 0, top: 59 }),
}));

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
}));

// Fixture hrefs only: no dua is written here.
const MIDDLE: DuaPager = {
  position: 2,
  total: 3,
  previousHref: '/duas/category/quran/0',
  nextHref: '/duas/category/quran/2',
};

describe('DuaPagerControls', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the previous and next controls with their labels', async () => {
    await renderUi(<DuaPagerControls pager={MIDDLE} />);

    expect(screen.getByRole('button', { name: 'السابق' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'التالي' })).toBeOnTheScreen();
  });

  it('replaces the route with the previous and next items of the pager', async () => {
    await renderUi(<DuaPagerControls pager={MIDDLE} />);

    await press(screen.getByRole('button', { name: 'السابق' }));
    expect(router.replace).toHaveBeenLastCalledWith('/duas/category/quran/0');

    await press(screen.getByRole('button', { name: 'التالي' }));
    expect(router.replace).toHaveBeenLastCalledWith('/duas/category/quran/2');
  });

  it('disables the previous control on the first item but keeps it on screen', async () => {
    await renderUi(<DuaPagerControls pager={{ ...MIDDLE, position: 1, previousHref: null }} />);

    const previous = screen.getByRole('button', { name: 'السابق' });
    expect(previous).toBeOnTheScreen();
    expect(previous.props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    await press(previous);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('disables the next control on the last item', async () => {
    await renderUi(<DuaPagerControls pager={{ ...MIDDLE, position: 3, nextHref: null }} />);

    const next = screen.getByRole('button', { name: 'التالي' });
    expect(next.props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    await press(next);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('draws no position, because the page header says it', async () => {
    await renderUi(<DuaPagerControls pager={MIDDLE} />);

    expect(screen.queryByTestId('dua-pager-controls-position')).toBeNull();
  });

  it('renders the English labels', async () => {
    await renderUi(<DuaPagerControls pager={MIDDLE} />, { locale: 'en' });

    expect(screen.getByRole('button', { name: 'Previous' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Next' })).toBeOnTheScreen();
  });
});
