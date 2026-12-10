// The source sheet (frame FiqhSourceFilter, ADR 0114): it saves once, after it has slid away. Placeholder names only.
import { fireEvent, waitFor } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';
import type { FiqhSourceList } from '../api/fiqh-api';

import { FiqhSourceSheet } from './FiqhSourceSheet';

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof import('react-native-reanimated')>('react-native-reanimated');
  return { __esModule: true, ...actual, default: actual.default, useReducedMotion: jest.fn(() => false) };
});

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 34, left: 0, right: 0, top: 47 }) };
});

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  useIsFocused: jest.fn(() => true),
}));


const LIST: FiqhSourceList = {
  branches: [
    { branch: 'hanafi', books: ['كتاب تجريبي ١', 'كتاب تجريبي ٢'], authors: [] },
    { branch: 'maliki', books: [], authors: [] },
    { branch: 'shafii', books: [], authors: [] },
    { branch: 'hanbali', books: [], authors: [] },
    { branch: 'fatwas', books: [], authors: ['مفتٍ تجريبي ١'] },
  ],
};

describe('FiqhSourceSheet', () => {
  beforeEach(() => {
    jest.mocked(useReducedMotion).mockReturnValue(false);
  });

  it('saves null when nothing was changed and done is pressed', async () => {
    const onDone = jest.fn();
    const view = await renderUi(<FiqhSourceSheet list={LIST} onDone={onDone} sources={null} />);

    fireEvent.press(view.getByRole('button', { name: 'تم' }));

    await waitFor(() => expect(onDone).toHaveBeenCalledWith(null));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('saves the saved selection as it was, when nothing was changed', async () => {
    const onDone = jest.fn();
    const view = await renderUi(
      <FiqhSourceSheet list={LIST} onDone={onDone} sources={{ branches: ['hanafi', 'fatwas'], excluded_books: ['كتاب تجريبي ٢'] }} />,
    );

    fireEvent.press(view.getByRole('button', { name: 'تم' }));

    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ branches: ['hanafi', 'fatwas'], excluded_books: ['كتاب تجريبي ٢'], excluded_authors: [] }));
  });

  it('saves once, after the sheet has slid away', async () => {
    const onDone = jest.fn();
    const view = await renderUi(<FiqhSourceSheet list={LIST} onDone={onDone} sources={null} />);

    fireEvent.press(view.getByRole('button', { name: 'تم' }));
    expect(onDone).not.toHaveBeenCalled();
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('uses theme tokens, with no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhSourceSheet.tsx')).toEqual([]);
  });
});
