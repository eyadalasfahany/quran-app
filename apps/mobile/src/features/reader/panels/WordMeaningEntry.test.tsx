import { quranTypeScale } from '@quran/design-tokens';

import { themes, uiFontFamilies } from '@/core/theme';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { WordMeaningEntry } from './WordMeaningEntry';

// Invented placeholder entry (ADR 0123 tests).
const WORD = 'كلمة';
const MEANING = 'معنى تجريبي';

describe('WordMeaningEntry', () => {
  it('shows the word in gold, then its meaning', async () => {
    const screen = await renderUi(<WordMeaningEntry meaning={MEANING} testID="entry" word={WORD} />);

    expect(screen.getByTestId('entry-word').props.children).toBe(WORD);
    expect(flatStyle(screen.getByTestId('entry-word').props.style)).toMatchObject({ color: themes.light.colors.gold });
    expect(screen.getByTestId('entry-meaning').props.children).toBe(MEANING);
  });

  it('is one accessible element that reads the word, then the meaning', async () => {
    const screen = await renderUi(<WordMeaningEntry meaning={MEANING} testID="entry" word={WORD} />);

    expect(screen.getByTestId('entry').props.accessible).toBe(true);
    expect(screen.getByTestId('entry').props.accessibilityLabel).toBe(`${WORD}، ${MEANING}`);
  });

  it('sets the meaning in the tafsir passage font, size and leading', async () => {
    const screen = await renderUi(<WordMeaningEntry bodyFontSize={17} fontScale={1} meaning={MEANING} testID="entry" word={WORD} />);

    expect(flatStyle(screen.getByTestId('entry-meaning').props.style)).toMatchObject({
      color: themes.light.colors.ink,
      fontFamily: uiFontFamilies[400],
      fontSize: 17,
      lineHeight: 30,
      writingDirection: 'rtl',
    });
  });

  it('keeps the word in the Quran word size, scaled by the reader setting, and not truncated', async () => {
    const screen = await renderUi(<WordMeaningEntry fontScale={1.1} meaning={MEANING} testID="entry" word={WORD} />);
    const block = screen.getByTestId('entry-word');

    expect(block.props.allowFontScaling).toBe(false);
    expect(flatStyle(block.props.style)).toMatchObject({ fontSize: quranTypeScale.quranWord.size * 1.1 });
    expect(block.props.numberOfLines).toBeUndefined();
  });

  it.each(locales)('reads right to left in %s', async (locale) => {
    const screen = await renderUi(<WordMeaningEntry meaning={MEANING} testID="entry" word={WORD} />, { locale });

    expect(flatStyle(screen.getByTestId('entry-meaning').props.style)).toMatchObject({
      textAlign: 'right',
      writingDirection: 'rtl',
    });
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/reader/panels/WordMeaningEntry.tsx')).toEqual([]);
  });

  it('reads the given word label in place of the word', async () => {
    const screen = await renderUi(<WordMeaningEntry meaning={MEANING} testID="entry" word={WORD} wordLabel="label" />);

    expect(screen.getByTestId('entry').props.accessibilityLabel).toBe(`label، ${MEANING}`);
  });
});
