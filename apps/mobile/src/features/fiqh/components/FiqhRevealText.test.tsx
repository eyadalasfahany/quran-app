// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { act } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { REVEAL_STEP_MS } from '@/core/theme/motion';

import { renderUi } from '../../../../jest/render-ui';

import { FiqhRevealText, REVEAL_MAX_STEPS, revealChunkEnds } from './FiqhRevealText';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof import('react-native-reanimated')>('react-native-reanimated');
  return { __esModule: true, ...actual, default: actual.default, useReducedMotion: jest.fn(() => false) };
});

// Placeholder text only (ADR 0106): diacritics and «» are here so the test proves they are never changed.
const TEXT = '«نَصٌّ تجريبي ١» — ليس حكمًا';
const WORDS = 'كلمة واحدة ثانية';

function shown(view: { getByTestId: (id: string) => { props: { children?: unknown } } }, id: string) {
  return view.getByTestId(id).props.children;
}

// Each step is its own async act, so the reveal's effects re-arm the next word between steps (as they do on a device).
async function stepAll() {
  for (let index = 0; index < 500; index += 1) {
    await act(async () => {
      jest.advanceTimersByTime(REVEAL_STEP_MS);
    });
  }
}

describe('FiqhRevealText', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.mocked(useReducedMotion).mockReturnValue(false);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('splits text into word chunks that cover every character', () => {
    expect(revealChunkEnds(WORDS)).toEqual([5, 11, 16]);
    expect(revealChunkEnds('  a')).toEqual([2, 3]);
    expect(revealChunkEnds('')).toEqual([]);
  });

  it('reveals a long text in at most REVEAL_MAX_STEPS steps and ends on the whole text', () => {
    const long = Array.from({ length: 400 }, () => 'كلمة').join(' ');
    const ends = revealChunkEnds(long);
    expect(ends.length).toBeLessThanOrEqual(REVEAL_MAX_STEPS);
    expect(ends[ends.length - 1]).toBe(long.length);
  });

  it('reveals word by word, one step at a time', async () => {
    const view = await renderUi(<FiqhRevealText testID="reveal" text={WORDS} />);

    expect(shown(view, 'reveal')).toBe('');
    await act(async () => {
      jest.advanceTimersByTime(REVEAL_STEP_MS);
    });
    expect(shown(view, 'reveal')).toBe('كلمة ');
    await act(async () => {
      jest.advanceTimersByTime(REVEAL_STEP_MS);
    });
    expect(shown(view, 'reveal')).toBe('كلمة واحدة ');
  });

  it('ends with exactly the text it was given, marks and diacritics included', async () => {
    const onDone = jest.fn();
    const view = await renderUi(<FiqhRevealText onDone={onDone} testID="reveal" text={TEXT} />);

    await stepAll();

    expect(shown(view, 'reveal')).toBe(TEXT);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('keeps the full text as the accessible label from the first frame', async () => {
    const view = await renderUi(<FiqhRevealText testID="reveal" text={WORDS} />);

    expect(view.getByLabelText(WORDS)).toBeOnTheScreen();
    expect(view.getByTestId('reveal')).toHaveProp('accessibilityRole', 'text');
  });

  it('shows the whole text at once with animate off, and calls onDone at once', async () => {
    const onDone = jest.fn();
    const view = await renderUi(<FiqhRevealText animate={false} onDone={onDone} testID="reveal" text={WORDS} />);

    expect(shown(view, 'reveal')).toBe(WORDS);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('shows the whole text at once under Reduce Motion', async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    const onDone = jest.fn();
    const view = await renderUi(<FiqhRevealText onDone={onDone} testID="reveal" text={WORDS} />);

    expect(shown(view, 'reveal')).toBe(WORDS);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('calls onDone once, when the last word is shown', async () => {
    const onDone = jest.fn();
    await renderUi(<FiqhRevealText onDone={onDone} text={WORDS} />);

    await act(async () => {
      jest.advanceTimersByTime(REVEAL_STEP_MS * 2);
    });
    expect(onDone).not.toHaveBeenCalled();
    await stepAll();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('never truncates: no line limit is set', async () => {
    const view = await renderUi(<FiqhRevealText animate={false} testID="reveal" text={TEXT} />);

    expect(view.getByTestId('reveal').props.numberOfLines).toBeUndefined();
  });

  it('renders in English as well', async () => {
    const view = await renderUi(<FiqhRevealText animate={false} testID="reveal" text="English placeholder" />, { locale: 'en' });

    expect(shown(view, 'reveal')).toBe('English placeholder');
  });

  it('draws in theme tokens, not raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhRevealText.tsx')).toEqual([]);
  });
});
