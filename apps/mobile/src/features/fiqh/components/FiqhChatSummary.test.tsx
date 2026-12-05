// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { fireEvent } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';
import type { FiqhSummary } from '../api/fiqh-api';

import { FiqhChatSummary } from './FiqhChatSummary';

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof import('react-native-reanimated')>('react-native-reanimated');
  return { __esModule: true, ...actual, default: actual.default, useReducedMotion: jest.fn(() => false) };
});

// Placeholder sentences (ADR 0106): no real summary text.
const SUMMARY: FiqhSummary = {
  sentences: [
    { text: 'جملة تجريبية أولى — ليست حكمًا.', cites: [1, 5] },
    { text: 'جملة تجريبية ثانية — ليست حكمًا.', cites: [3] },
  ],
};

describe('FiqhChatSummary', () => {
  beforeEach(() => {
    jest.mocked(useReducedMotion).mockReturnValue(false);
  });

  it('shows the gold label and every sentence', async () => {
    const view = await renderUi(<FiqhChatSummary onCite={() => undefined} summary={SUMMARY} />);

    expect(view.getByText('ملخص آلي')).toBeOnTheScreen();
    expect(view.getByText('جملة تجريبية أولى — ليست حكمًا.', { exact: false })).toBeOnTheScreen();
    expect(view.getByText('جملة تجريبية ثانية — ليست حكمًا.', { exact: false })).toBeOnTheScreen();
  });

  it('shows each cite number as a button labelled with its passage', async () => {
    const view = await renderUi(<FiqhChatSummary onCite={() => undefined} summary={SUMMARY} />);

    expect(view.getByRole('button', { name: 'فتح النص ١' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'فتح النص ٥' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'فتح النص ٣' })).toBeOnTheScreen();
  });

  it('calls onCite with the number of the cite that was pressed', async () => {
    const onCite = jest.fn();
    const view = await renderUi(<FiqhChatSummary onCite={onCite} summary={SUMMARY} />);

    fireEvent.press(view.getByRole('button', { name: 'فتح النص ٥' }));

    expect(onCite).toHaveBeenCalledWith(5);
  });

  it('renders the English label in English', async () => {
    const view = await renderUi(<FiqhChatSummary onCite={() => undefined} summary={SUMMARY} />, { locale: 'en' });

    expect(view.getByText('Automatic summary')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Open passage 1' })).toBeOnTheScreen();
  });

  it('draws the label in the gold-ink token, not a raw colour', async () => {
    await await renderUi(<FiqhChatSummary onCite={() => undefined} summary={SUMMARY} />);

    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhChatSummary.tsx')).toEqual([]);
  });
});
