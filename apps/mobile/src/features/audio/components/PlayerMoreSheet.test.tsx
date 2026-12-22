import { fireEvent, waitFor } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { setRepeat } from '../player';
import { initialPlayerState, usePlayerStore } from '../playerStore';

import { PlayerMoreSheet } from './PlayerMoreSheet';

jest.mock('../player', () => ({ setRepeat: jest.fn(() => true) }));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }) };
});

jest.mock('expo-symbols', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SymbolView: () => createElement(View, {} as ComponentProps<typeof View>) };
});

function sheet(props: Partial<ComponentProps<typeof PlayerMoreSheet>> = {}) {
  const handlers = { onClose: jest.fn(), onOpenRange: jest.fn() };
  return { handlers, element: <PlayerMoreSheet onClose={handlers.onClose} onOpenRange={handlers.onOpenRange} versesCount={7} visible {...props} /> };
}

describe('PlayerMoreSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    usePlayerStore.setState({ ...initialPlayerState, chapterId: 1 });
  });

  it('renders nothing when hidden', async () => {
    const { element } = sheet({ visible: false });
    const view = await renderUi(element, { theme: 'dark' });

    expect(view.queryByTestId('player-more-sheet')).toBeNull();
  });

  it.each(locales)('shows the title and the three groups for %s', async (locale) => {
    const { element } = sheet();
    const view = await renderUi(element, { locale, theme: 'dark' });

    expect(view.getByRole('header', { name: locale === 'ar' ? 'خيارات التشغيل' : 'Playback options' })).toBeOnTheScreen();
    expect(view.getByTestId('player-more-speed-chips')).toBeOnTheScreen();
    expect(view.getByTestId('player-option-range')).toBeOnTheScreen();
    expect(view.getByTestId('player-more-repeat-chips')).toBeOnTheScreen();
  });

  it('draws one sheet with a grabber, holding the title row and the settings card (frame PlayerV2More)', async () => {
    const { element } = sheet();
    const view = await renderUi(element, { theme: 'dark' });

    expect(flatStyle(view.getByTestId('player-more-sheet-card').props.style)).toMatchObject({ borderTopLeftRadius: 28 });
    expect(view.getByTestId('player-more-sheet-grabber', { includeHiddenElements: true })).toBeTruthy();
    expect(view.getByTestId('player-more-done')).toBeTruthy();
    expect(view.getAllByTestId('player-more-divider', { includeHiddenElements: true })).toHaveLength(1);
  });

  it('sets the speed from a chip', async () => {
    const { element } = sheet();
    const view = await renderUi(element, { theme: 'dark' });

    fireEvent.press(view.getByRole('radio', { name: '×١٫٥' }));

    expect(usePlayerStore.getState().rate).toBe(1.5);
    await waitFor(() => expect(view.getByRole('radio', { name: '×١٫٥' }).props.accessibilityState).toMatchObject({ checked: true }));
  });

  it('repeats the recited ayah with the chosen count', async () => {
    usePlayerStore.setState({ activeVerseId: 5, chapterId: 1 });
    const { element } = sheet();
    const view = await renderUi(element, { theme: 'dark' });

    fireEvent.press(view.getByRole('radio', { name: '×٥' }));

    expect(setRepeat).toHaveBeenCalledWith({ fromVerseId: 5, toVerseId: 5, count: 5 });
  });

  it('keeps the repeat chips disabled with no recited ayah', async () => {
    const { element } = sheet();
    const view = await renderUi(element, { theme: 'dark' });

    expect(view.getByRole('radio', { name: '×٥' })).toBeDisabled();
    fireEvent.press(view.getByRole('radio', { name: '×٥' }));

    expect(setRepeat).not.toHaveBeenCalled();
  });

  it('is disabled without a recited ayah and does not open the range picker', async () => {
    const { element, handlers } = sheet();
    const view = await renderUi(element, { theme: 'dark' });

    expect(view.getByTestId('player-option-range')).toBeDisabled();
    fireEvent.press(view.getByTestId('player-option-range'));

    expect(handlers.onOpenRange).not.toHaveBeenCalled();
  });

  it('hands off to the range picker when the range row is pressed', async () => {
    usePlayerStore.setState({ activeVerseId: 5, chapterId: 1 });
    const { element, handlers } = sheet();
    const view = await renderUi(element, { theme: 'dark' });

    fireEvent.press(view.getByTestId('player-option-range'));

    await waitFor(() => expect(handlers.onOpenRange).toHaveBeenCalledTimes(1));
    expect(handlers.onClose).not.toHaveBeenCalled();
  });

  it('closes with Done', async () => {
    const { element, handlers } = sheet();
    const view = await renderUi(element, { theme: 'dark' });

    fireEvent.press(view.getByRole('button', { name: 'تم' }));

    await waitFor(() => expect(handlers.onClose).toHaveBeenCalledTimes(1));
  });

  it('uses no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/audio/components/PlayerMoreSheet.tsx')).toEqual([]);
  });
});
