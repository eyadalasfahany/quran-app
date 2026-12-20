import { fireEvent, waitFor } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { PlayerReciterSheet } from './PlayerReciterSheet';

// The list has its own suite; here it only reports the query it gets.
jest.mock('./PlayerReciterList', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    PlayerReciterList: ({ query }: { query?: string }) => createElement(Text, { testID: 'list-query' }, `q:${query ?? ''}`),
  };
});

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }) };
});

jest.mock('expo-symbols', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SymbolView: () => createElement(View, {} as ComponentProps<typeof View>) };
});

describe('PlayerReciterSheet', () => {
  it('renders nothing when hidden', async () => {
    const view = await renderUi(<GestureHandlerRootView><PlayerReciterSheet onClose={jest.fn()} visible={false} /></GestureHandlerRootView>, { theme: 'dark' });

    expect(view.queryByTestId('player-reciters-sheet')).toBeNull();
  });

  it.each(locales)('shows the title, the search field and the list in %s', async (locale) => {
    const view = await renderUi(<GestureHandlerRootView><PlayerReciterSheet onClose={jest.fn()} visible /></GestureHandlerRootView>, { locale, theme: 'dark' });

    expect(view.getByRole('header', { name: locale === 'ar' ? 'القرّاء' : 'Reciters' })).toBeOnTheScreen();
    expect(view.getByLabelText(locale === 'ar' ? 'ابحث عن قارئ' : 'Search for a reciter')).toBeOnTheScreen();
    expect(view.getByTestId('list-query')).toHaveTextContent('q:');
    expect(view.getByTestId('player-reciters-sheet').props.accessibilityViewIsModal).toBe(true);
  });

  it('passes the typed query to the list', async () => {
    const view = await renderUi(<GestureHandlerRootView><PlayerReciterSheet onClose={jest.fn()} visible /></GestureHandlerRootView>, { theme: 'dark' });

    fireEvent.changeText(view.getByTestId('player-reciters-search-input'), 'حصري');

    await waitFor(() => expect(view.getByTestId('list-query')).toHaveTextContent('q:حصري'));
  });

  it('has a done button', async () => {
    const view = await renderUi(<GestureHandlerRootView><PlayerReciterSheet onClose={jest.fn()} visible /></GestureHandlerRootView>, { theme: 'dark' });

    expect(view.getByRole('button', { name: 'تم' })).toBeOnTheScreen();
  });

  it('uses no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/audio/components/PlayerReciterSheet.tsx')).toEqual([]);
  });
});
