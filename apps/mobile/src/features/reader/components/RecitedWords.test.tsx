import { Platform, Text } from 'react-native';

import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { quranGlyphs } from '@/shared/ui/quran-glyphs';

import { RecitedWords } from './RecitedWords';

const TEXT = 'ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ ۛ فِيهِ';
// The drawn ayah: the glyph map of the stored text (ADR 0142).
const DRAWN = quranGlyphs(TEXT);

describe('RecitedWords', () => {
  it.each(locales)('draws every byte and marks the recited word in %s', async (locale) => {
    const view = await renderUi(
      <Text testID="ayah">
        <RecitedWords activeWord={4} testID="ayah" text={TEXT} />
      </Text>,
      { locale },
    );

    expect(view.getByTestId('ayah')).toHaveTextContent(DRAWN);
    expect(view.getByTestId('ayah-word')).toHaveTextContent(quranGlyphs('رَيْبَ'));
    expect(flatStyle(view.getByTestId('ayah-word').props.style)).toMatchObject({
      backgroundColor: themes.light.colors.brandSurface,
      color: themes.light.colors.onBrandSurface,
    });
  });

  it('counts past a waqf mark standing as its own token', async () => {
    const view = await renderUi(
      <Text>
        <RecitedWords activeWord={5} testID="ayah" text={TEXT} />
      </Text>,
    );

    expect(view.getByTestId('ayah-word')).toHaveTextContent(quranGlyphs('فِيهِ'));
  });

  it('leaves the wash to the pill in colour marking, and keeps the testID', async () => {
    const view = await renderUi(
      <Text>
        <RecitedWords activeWord={4} marking="color" testID="ayah" text={TEXT} />
      </Text>,
    );

    const word = view.getByTestId('ayah-word');
    expect(word).toHaveTextContent(quranGlyphs('رَيْبَ'));
    expect(flatStyle(word.props.style)).toMatchObject({ color: themes.light.colors.onBrandSurface });
    expect(flatStyle(word.props.style).backgroundColor).toBeUndefined();
  });

  it('turns the ink to onBrandSurface in colour marking only while colored', async () => {
    const view = await renderUi(
      <Text>
        <RecitedWords activeWord={4} colored={false} marking="color" testID="ayah" text={TEXT} />
      </Text>,
    );

    const word = view.getByTestId('ayah-word');
    expect(flatStyle(word.props.style).color).toBeUndefined();
    expect(flatStyle(word.props.style).backgroundColor).toBeUndefined();
  });

  it('uses no raw colour literals', () => {
    expect(featureComponentLiterals('features/reader/components/RecitedWords.tsx')).toEqual([]);
  });

  it('colours the tajweed runs in the pieces that are not recited, and keeps the recited word on its own ink', async () => {
    const view = await renderUi(
      <Text>
        <RecitedWords
          activeWord={2}
          tajweed={[
            { colour: 'red', end: 5, start: 0 },
            { colour: 'green', end: 13, start: 11 },
          ]}
          testID="ayah"
          text="alpha beta gamma"
        />
      </Text>,
    );

    expect(view.getByText('alpha')).toHaveStyle({ color: themes.light.tajweed.red });
    expect(view.getByTestId('ayah-word')).toHaveTextContent('beta');
    expect(view.getByTestId('ayah-word').props.style).not.toEqual(expect.objectContaining({ color: themes.light.tajweed.green }));
    expect(view.getByText('ga')).toHaveStyle({ color: themes.light.tajweed.green });
    expect(view.getByText('mma')).not.toHaveStyle({ color: themes.light.tajweed.green });
  });

  it('draws every character of the text with tajweed on', async () => {
    const view = await renderUi(
      <Text testID="ayah">
        <RecitedWords activeWord={0} tajweed={[{ colour: 'gold', end: 7, start: 3 }]} text="alpha beta gamma" />
      </Text>,
    );

    expect(view.getByTestId('ayah')).toHaveTextContent('alpha beta gamma');
  });

  it('draws the ayah plain on Android, where a colour change inside a word would break the joins', async () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'android' });
    try {
      const view = await renderUi(
        <Text testID="ayah">
          <RecitedWords activeWord={0} tajweed={[{ colour: 'gold', end: 7, start: 3 }]} text="alpha beta gamma" />
        </Text>,
      );

      expect(view.getByTestId('ayah')).toHaveTextContent('alpha beta gamma');
      expect(view.getByText('alpha beta gamma')).not.toHaveStyle({ color: themes.light.tajweed.gold });
    } finally {
      Object.defineProperty(Platform, 'OS', { configurable: true, get: () => original });
    }
  });
});
