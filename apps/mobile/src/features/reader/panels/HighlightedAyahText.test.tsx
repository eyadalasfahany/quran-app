import { quranTypeScale } from '@quran/design-tokens';

import { themes } from '@/core/theme';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import type { WordRecord } from '../data/words';
import { HighlightedAyahText } from './HighlightedAyahText';

// Invented placeholder words (ADR 0123 tests): the component only needs the strings it is given.
const WORDS: WordRecord[] = [
  { verseId: 1, position: 1, charType: 'word', textUthmani: 'كلمة', textImlaei: 'كلمة' },
  { verseId: 1, position: 2, charType: 'word', textUthmani: 'أ', textImlaei: 'أ' },
  { verseId: 1, position: 3, charType: 'word', textUthmani: 'ب', textImlaei: 'ب' },
];

function textOf(node: unknown): string {
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (node && typeof node === 'object' && 'props' in node) {
    return textOf((node as { props: { children?: unknown } }).props.children);
  }
  return '';
}

describe('HighlightedAyahText', () => {
  it('joins the words with single spaces and adds the ayah number, without changing a character', async () => {
    const screen = await renderUi(
      <HighlightedAyahText highlighted={new Set()} testID="ayah" textUthmani="كلمة أ ب" verseNumber={2} words={WORDS} />,
    );

    expect(textOf(screen.getByTestId('ayah').props.children)).toBe('كلمة أ ب ﴿٢﴾');
  });

  it('shades only the highlighted words, in the gold tint', async () => {
    const screen = await renderUi(
      <HighlightedAyahText highlighted={new Set([2])} testID="ayah" textUthmani="كلمة أ ب" verseNumber={2} words={WORDS} />,
    );

    expect(flatStyle(screen.getByTestId('ayah-marked-2').props.style)).toMatchObject({
      backgroundColor: themes.light.colors.highlightGold,
    });
    expect(screen.queryByTestId('ayah-marked-1')).toBeNull();
    expect(screen.queryByTestId('ayah-marked-3')).toBeNull();
  });

  it('shows the plain Uthmani text when the words are not available', async () => {
    const screen = await renderUi(
      <HighlightedAyahText highlighted={new Set()} testID="ayah" textUthmani="نص مخزن" verseNumber={1} words={[]} />,
    );

    expect(textOf(screen.getByTestId('ayah').props.children)).toBe('نص مخزن ﴿١﴾');
  });

  it.each(locales)('sets the Quran block in the panel size with the reader scale in %s', async (locale) => {
    const screen = await renderUi(
      <HighlightedAyahText fontScale={1.2} highlighted={new Set()} testID="ayah" textUthmani="كلمة" verseNumber={1} words={WORDS.slice(0, 1)} />,
      { locale },
    );

    expect(screen.getByTestId('ayah').props.allowFontScaling).toBe(false);
    expect(flatStyle(screen.getByTestId('ayah').props.style)).toMatchObject({
      fontSize: quranTypeScale.quranPanel.size * 1.2,
    });
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/reader/panels/HighlightedAyahText.tsx')).toEqual([]);
  });
});
