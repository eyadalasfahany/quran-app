import { createElement, Fragment, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { renderUi } from '../../../jest/render-ui';

import { quranGlyphChildren, plainQuranText } from './quran-glyph-children';
import { quranGlyphs } from './quran-glyphs';
import { QuranText } from './QuranText';

const SUKUN = '\u0652';
const TANWEEN = '\u064B';
const ORNATE_OPEN = '\uFD3F';
const ORNATE_CLOSE = '\uFD3E';

// An element that draws its own text and is not a Text: it breaks a Quran string (as AyahEndMark does).
function Opaque({ children }: { children?: ReactNode }) {
  return <View>{children}</View>;
}

describe('quranGlyphChildren', () => {
  it('leaves a string that needs no change as a plain string', () => {
    expect(quranGlyphChildren('plain text')).toBe('plain text');
  });

  it('maps a string through the glyph map', () => {
    expect(quranGlyphChildren(SUKUN)).toBe('\u06E1');
  });

  it('gives a tanween the sequential form when the letter is inside a nested Text', async () => {
    const view = await renderUi(
      <QuranText variant="quranReading">
        {`${TANWEEN} `}
        <Text testID="inner">{'\u0628'}</Text>
      </QuranText>,
    );

    expect(view.getByTestId('inner').props.children).toBe('\u0628');
    expect(view.getByText(`\u0657 \u0628`, { exact: false })).toBeOnTheScreen();
  });

  it('breaks the string at an opaque element, so a tanween cannot see past it', () => {
    const drawn = quranGlyphChildren([TANWEEN, <Opaque key="mark" />, ' \u0628']) as ReactNode[];

    expect(drawn[0]).toBe(TANWEEN);
    expect(drawn[2]).toBe(' \u0628');
  });

  it('keeps the element keys, and gives an unkeyed rebuilt Text its position as its key', () => {
    // The second element has no key on purpose: createElement keeps the lint rule quiet about an unkeyed array child.
    const drawn = quranGlyphChildren([
      <Text key="first">{SUKUN}</Text>,
      createElement(Text, {}, SUKUN),
    ]) as ReactNode[];

    expect((drawn[0] as { key: string }).key).toBe('first');
    expect((drawn[1] as { key: string }).key).toBe('glyph-1');
  });

  it('wraps the ornate brackets and the Arabic-Indic digits in the ornament font', () => {
    const drawn = quranGlyphChildren(`x ${ORNATE_OPEN}\u0661${ORNATE_CLOSE}`) as ReactNode[];

    expect(drawn[0]).toBe('x ');
    expect(drawn[1]).toEqual(expect.objectContaining({ props: expect.objectContaining({ children: `${ORNATE_OPEN}\u0661${ORNATE_CLOSE}` }) }));
  });

  it('draws a verse with an ayah marker, and the ornament run in its own Text', async () => {
    const view = await renderUi(
      <QuranText variant="quranReading">{`\u0628\u0652 ${ORNATE_OPEN}\u0661${ORNATE_CLOSE}`}</QuranText>,
    );

    expect(view.getByText(`${ORNATE_OPEN}\u0661${ORNATE_CLOSE}`)).toBeOnTheScreen();
    expect(view.getByLabelText(`\u0628\u0652 ${ORNATE_OPEN}\u0661${ORNATE_CLOSE}`)).toBeOnTheScreen();
  });

  it('logs no React key warning for a string, a nested Text and an ornament string together', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      await renderUi(
        <QuranText variant="quranReading">
          {`\u0628\u0652 `}
          <Text>{SUKUN}</Text>
          {` ${ORNATE_OPEN}\u0661${ORNATE_CLOSE}`}
        </QuranText>,
      );

      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });
});

describe('plainQuranText', () => {
  it('joins the original text of strings, numbers and nested Texts, in order', () => {
    expect(plainQuranText(['a', 1, <Text key="t">{SUKUN}</Text>, <Fragment key="f">{'b'}</Fragment>])).toBe(`a1${SUKUN}b`);
  });

  it('is null when an opaque element is inside', () => {
    expect(plainQuranText(['a', <Opaque key="o" />])).toBeNull();
  });

  it('gives the stored text, not the drawn one', () => {
    expect(plainQuranText(SUKUN)).toBe(SUKUN);
    expect(quranGlyphs(SUKUN)).not.toBe(SUKUN);
  });
});
