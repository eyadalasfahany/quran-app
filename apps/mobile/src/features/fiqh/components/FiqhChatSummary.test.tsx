// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { act, fireEvent } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { REVEAL_STEP_MS } from '@/core/theme/motion';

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

describe('FiqhChatSummary reveal (ADR 0131)', () => {
  const FIRST = SUMMARY.sentences[0]!.text;
  const SECOND = SUMMARY.sentences[1]!.text;

  beforeEach(() => {
    jest.mocked(useReducedMotion).mockReturnValue(false);
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // Advances one written word at a time until `done` holds (bounded, so a broken reveal fails instead of hanging).
  async function writeUntil(done: () => boolean) {
    for (let step = 0; step < 400 && !done(); step += 1) {
      await act(async () => {
        jest.advanceTimersByTime(REVEAL_STEP_MS);
      });
    }
  }

  it('writes the first sentence before the second one exists', async () => {
    const view = await renderUi(<FiqhChatSummary onCite={() => undefined} reveal summary={SUMMARY} />);

    expect(view.getByLabelText(FIRST)).toBeOnTheScreen();
    expect(view.queryByLabelText(SECOND)).toBeNull();
    expect(view.queryByRole('button', { name: 'فتح النص ١' })).toBeNull();
  });

  it('shows a sentence cites once its text is written, then starts the next sentence', async () => {
    const view = await renderUi(<FiqhChatSummary onCite={() => undefined} reveal summary={SUMMARY} />);

    await writeUntil(() => view.queryByLabelText(SECOND) !== null);

    expect(view.getByText(FIRST, { exact: false })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'فتح النص ١' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'فتح النص ٥' })).toBeOnTheScreen();
    expect(view.queryByRole('button', { name: 'فتح النص ٣' })).toBeNull();

    await writeUntil(() => view.queryByRole('button', { name: 'فتح النص ٣' }) !== null);

    expect(view.getByText(SECOND, { exact: false })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'فتح النص ٣' })).toBeOnTheScreen();
  });

  it('calls onWritten once, after the last sentence is written', async () => {
    const onWritten = jest.fn();
    const view = await renderUi(<FiqhChatSummary onCite={() => undefined} onWritten={onWritten} reveal summary={SUMMARY} />);

    expect(onWritten).not.toHaveBeenCalled();

    await writeUntil(() => onWritten.mock.calls.length > 0);

    expect(view.getByText(SECOND, { exact: false })).toBeOnTheScreen();
    expect(onWritten).toHaveBeenCalledTimes(1);

    await act(async () => {
      jest.advanceTimersByTime(REVEAL_STEP_MS * 20);
    });
    expect(onWritten).toHaveBeenCalledTimes(1);
  });

  it('without reveal shows every sentence and cite at once, and calls onWritten', async () => {
    const onWritten = jest.fn();
    const view = await renderUi(<FiqhChatSummary onCite={() => undefined} onWritten={onWritten} summary={SUMMARY} />);

    expect(view.getByText(FIRST, { exact: false })).toBeOnTheScreen();
    expect(view.getByText(SECOND, { exact: false })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'فتح النص ٣' })).toBeOnTheScreen();
    expect(onWritten).toHaveBeenCalledTimes(1);
  });

  it('with Reduce Motion on shows every sentence at once, and calls onWritten', async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    const onWritten = jest.fn();
    const view = await renderUi(<FiqhChatSummary onCite={() => undefined} onWritten={onWritten} reveal summary={SUMMARY} />);

    expect(view.getByText(FIRST, { exact: false })).toBeOnTheScreen();
    expect(view.getByText(SECOND, { exact: false })).toBeOnTheScreen();
    expect(onWritten).toHaveBeenCalledTimes(1);
  });
});
