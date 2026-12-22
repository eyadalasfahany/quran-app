import { fireEvent, waitFor, within } from '@testing-library/react-native';
import { Text } from 'react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { KhatmaSheet } from './KhatmaSheet';

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));

describe('KhatmaSheet', () => {
  it.each(locales)('shows the title, note and content, and closes from the scrim (%s)', async (locale) => {
    const onClose = jest.fn();
    const view = await renderUi(
      <KhatmaSheet actions={<Text>action</Text>} note="note" onClose={onClose} testID="sheet" title="title">
        <Text>content</Text>
      </KhatmaSheet>,
      { locale },
    );
    expect(view.getByRole('header', { name: 'title' })).toBeOnTheScreen();
    expect(view.getByText('note')).toBeOnTheScreen();
    expect(view.getByText('content')).toBeOnTheScreen();
    expect(within(view.getByTestId('sheet-footer')).getByText('action')).toBeOnTheScreen();
    await fireEvent.press(view.getByTestId('sheet-backdrop', { includeHiddenElements: true }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/khatma/components/KhatmaSheet.tsx')).toEqual([]);
  });
});
