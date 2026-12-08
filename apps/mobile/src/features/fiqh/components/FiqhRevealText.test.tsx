// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { act, fireEvent } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { themes } from '@/core/theme';
import { REVEAL_STEP_MS } from '@/core/theme/motion';

import { flatStyle, renderUi } from '../../../../jest/render-ui';

import type { FiqhQuoteLink } from '../api/fiqh-api';
import type { TextLink } from '../utils/quoteLinks';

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

describe('FiqhRevealText focus (ADR 0110)', () => {
  // Placeholder text only (ADR 0106). The focus part is the middle phrase; the offsets are UTF-16 into the text.
  const FOCUS_WORDS = 'نص الجواب';
  const TEXT_F = `«كلمة قبل ${FOCUS_WORDS} كلمة بعد»`;
  const START = TEXT_F.indexOf(FOCUS_WORDS);
  const FOCUS = { start: START, end: START + FOCUS_WORDS.length };
  const colors = themes.light.colors;

  type Run = { text: string; color: unknown };

  // The runs are the children of the text, one nested Text each; a plain string means no runs.
  function runsOf(view: Awaited<ReturnType<typeof renderUi>>, id: string): Run[] | string {
    const children: unknown = view.getByTestId(id).props.children;
    if (!Array.isArray(children)) {
      return children as string;
    }
    return (children as { props: { children: string; style: unknown } }[]).map((run) => ({
      text: run.props.children,
      color: flatStyle(run.props.style).color,
    }));
  }

  beforeEach(() => {
    jest.useFakeTimers();
    jest.mocked(useReducedMotion).mockReturnValue(false);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('draws the text before and after the focus in the muted ink, and the focus in the normal ink', async () => {
    const view = await renderUi(<FiqhRevealText animate={false} focus={FOCUS} testID="reveal" text={TEXT_F} />);

    expect(runsOf(view, 'reveal')).toEqual([
      { text: TEXT_F.slice(0, START), color: colors.inkMuted },
      { text: FOCUS_WORDS, color: colors.ink },
      { text: TEXT_F.slice(FOCUS.end), color: colors.inkMuted },
    ]);
  });

  it('keeps the full text as the accessible label, with the focus runs present', async () => {
    const view = await renderUi(<FiqhRevealText animate={false} focus={FOCUS} testID="reveal" text={TEXT_F} />);

    expect(view.getByLabelText(TEXT_F)).toBeOnTheScreen();
    expect(view.getByTestId('reveal')).toHaveProp('accessibilityRole', 'text');
  });

  it('slices the runs by the shown end while the text reveals, and the focus run stays empty until it starts', async () => {
    const view = await renderUi(<FiqhRevealText focus={FOCUS} testID="reveal" text={TEXT_F} />);

    expect(runsOf(view, 'reveal')).toEqual([
      { text: '', color: colors.inkMuted },
      { text: '', color: colors.ink },
      { text: '', color: colors.inkMuted },
    ]);
    // Step until the focus has started but not finished; the text after it must still be empty.
    let sawPartialFocus = false;
    for (let index = 0; index < 500; index += 1) {
      await act(async () => {
        jest.advanceTimersByTime(REVEAL_STEP_MS);
      });
      const [, inside, after] = runsOf(view, 'reveal') as [Run, Run, Run];
      if (inside.text.length > 0 && inside.text !== FOCUS_WORDS) {
        sawPartialFocus = true;
        expect(after.text).toBe('');
        expect(FOCUS_WORDS.startsWith(inside.text)).toBe(true);
      }
    }
    expect(sawPartialFocus).toBe(true);
    expect(runsOf(view, 'reveal')).toEqual([
      { text: TEXT_F.slice(0, START), color: colors.inkMuted },
      { text: FOCUS_WORDS, color: colors.ink },
      { text: TEXT_F.slice(FOCUS.end), color: colors.inkMuted },
    ]);
  });

  it('shows the text before the focus while the focus has not started', async () => {
    const view = await renderUi(<FiqhRevealText focus={FOCUS} testID="reveal" text={TEXT_F} />);

    for (let index = 0; index < 2; index += 1) {
      await act(async () => {
        jest.advanceTimersByTime(REVEAL_STEP_MS);
      });
    }
    const [before, inside, after] = runsOf(view, 'reveal') as [Run, Run, Run];
    expect(before.text.length).toBeGreaterThan(0);
    expect(inside.text).toBe('');
    expect(after.text).toBe('');
  });

  it('keeps a null focus as one plain run, as before', async () => {
    const view = await renderUi(<FiqhRevealText animate={false} focus={null} testID="reveal" text={TEXT_F} />);

    expect(runsOf(view, 'reveal')).toBe(TEXT_F);
  });

  it('keeps a missing focus as one plain run, as before', async () => {
    const view = await renderUi(<FiqhRevealText animate={false} testID="reveal" text={TEXT_F} />);

    expect(runsOf(view, 'reveal')).toBe(TEXT_F);
  });

  it('renders the focus runs in English too', async () => {
    const view = await renderUi(<FiqhRevealText animate={false} focus={FOCUS} testID="reveal" text={TEXT_F} />, { locale: 'en' });

    expect(runsOf(view, 'reveal')).toHaveLength(3);
    expect(view.getByLabelText(TEXT_F)).toBeOnTheScreen();
  });
});

describe('FiqhRevealText links (ADR 0113)', () => {
  // Placeholder text only (ADR 0106). The link covers the middle words, so its offsets come from the text itself.
  const LINKED_WORDS = 'آية مقتبسة';
  const LINK_TEXT = `«قبل ${LINKED_WORDS} بعد»`;
  const LINK_START = LINK_TEXT.indexOf(LINKED_WORDS);
  const PAYLOAD: FiqhQuoteLink = {
    kind: 'ayah',
    start: 0,
    end: 1,
    verse_key: '1:1',
    collection: null,
    hadith_number: null,
  };
  const LABEL = 'آية · فصل تجريبي ١';
  const LINKS: TextLink[] = [{ start: LINK_START, end: LINK_START + LINKED_WORDS.length, link: PAYLOAD, label: LABEL }];
  const colors = themes.light.colors;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.mocked(useReducedMotion).mockReturnValue(false);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('draws the linked words as a link with the reference label, and presses through onOpenLink', async () => {
    const onOpenLink = jest.fn();
    const view = await renderUi(
      <FiqhRevealText animate={false} links={LINKS} onOpenLink={onOpenLink} testID="reveal" text={LINK_TEXT} />,
    );

    fireEvent.press(view.getByRole('link', { name: LABEL }));

    expect(onOpenLink).toHaveBeenCalledWith(PAYLOAD);
  });

  it('keeps the whole quote as the accessible label, with the link in it', async () => {
    const view = await renderUi(<FiqhRevealText animate={false} links={LINKS} testID="reveal" text={LINK_TEXT} />);

    expect(view.getByLabelText(LINK_TEXT)).toBeOnTheScreen();
  });

  it('shows the plain text when there are no links, and no link role', async () => {
    const view = await renderUi(<FiqhRevealText animate={false} links={[]} testID="reveal" text={LINK_TEXT} />);

    expect(view.queryByRole('link')).toBeNull();
    expect(view.getByTestId('reveal').props.children).toBe(LINK_TEXT);
  });

  it('is not pressable until its words show', async () => {
    const view = await renderUi(<FiqhRevealText links={LINKS} testID="reveal" text={LINK_TEXT} />);

    expect(view.queryByRole('link')).toBeNull();
    await act(async () => {
      jest.advanceTimersByTime(REVEAL_STEP_MS * 100);
    });
    await stepAll();
    expect(view.getByRole('link', { name: LABEL })).toBeOnTheScreen();
  });

  it('keeps the focus colour under a link: the linked words in ink when they are the focus', async () => {
    const focus = { start: LINK_START, end: LINK_START + LINKED_WORDS.length };
    const view = await renderUi(
      <FiqhRevealText animate={false} focus={focus} links={LINKS} testID="reveal" text={LINK_TEXT} />,
    );

    expect(flatStyle(view.getByRole('link', { name: LABEL }).props.style).color).toBe(colors.ink);
  });

  it('gives a link outside the focus the muted ink', async () => {
    const focus = { start: 0, end: 2 };
    const view = await renderUi(
      <FiqhRevealText animate={false} focus={focus} links={LINKS} testID="reveal" text={LINK_TEXT} />,
    );

    expect(flatStyle(view.getByRole('link', { name: LABEL }).props.style).color).toBe(colors.inkMuted);
  });
});
