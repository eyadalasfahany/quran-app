import { shareCardPalettes } from '@quran/design-tokens';
import { Children, type ReactElement } from 'react';

import { flatStyle, renderUi } from '../../../../../jest/render-ui';
import { ayahImageParts, ayahImageText } from '../ayah-image-text';

import { AyahShareCard, type AyahShareCardProps } from './AyahShareCard';

const SHOWN = { includeHiddenElements: true } as const;

// Real Quran text (the basmala). The card must show it byte for byte, so the test compares the exact string.
const basmala = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
const second = 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ ۖ';
const verses = [
  { verseNumber: 1, textUthmani: basmala },
  { verseNumber: 2, textUthmani: second },
];
const parts = ayahImageParts(verses);
const text = ayahImageText(verses);

function card(props: Partial<AyahShareCardProps> = {}) {
  return (
    <AyahShareCard
      caption="الفاتحة · الآية ١"
      captionDirection="rtl"
      fontSize={58}
      mark="بواسطة تطبيق طيبة"
      palette={shareCardPalettes.green}
      parts={parts}
      text={text}
      width={540}
      {...props}
    />
  );
}

// The plain paragraph the ayat's Text draws, rebuilt from its children: strings as they are, marker Texts by their text.
function paragraphOf(children: unknown): string {
  return Children.toArray(children as never)
    .map((child) => (typeof child === 'string' ? child : (child as ReactElement<{ children: string }>).props.children))
    .join('');
}

describe('AyahShareCard', () => {
  it('renders the ayat exactly as stored, byte for byte, with the markers in between', async () => {
    const view = await renderUi(card(), { locale: 'ar' });

    expect(paragraphOf(view.getByTestId('ayah-share-card-text').props.children)).toBe(text);
  });

  it('keeps each ayah text as its own child, unchanged', async () => {
    const view = await renderUi(card(), { locale: 'ar' });
    const children = Children.toArray(view.getByTestId('ayah-share-card-text').props.children);

    expect(children[0]).toBe(basmala);
    expect(children).toContain(second);
  });

  it('draws each marker in the palette accent colour', async () => {
    const view = await renderUi(card({ palette: shareCardPalettes.white }), { locale: 'ar' });

    expect(flatStyle(view.getByText('﴿١﴾').props.style).color).toBe(shareCardPalettes.white.accent);
    expect(flatStyle(view.getByText('﴿٢﴾').props.style).color).toBe(shareCardPalettes.white.accent);
  });

  it('draws the ayat in the palette ink, not the accent', async () => {
    const view = await renderUi(card(), { locale: 'ar' });

    expect(flatStyle(view.getByTestId('ayah-share-card-text').props.style).color).toBe(shareCardPalettes.green.ink);
  });

  it('renders the caption and the mark', async () => {
    const view = await renderUi(card(), { locale: 'ar' });

    expect(view.getByTestId('ayah-share-card-caption').props.children).toBe('الفاتحة · الآية ١');
    expect(view.getByTestId('ayah-share-card-mark').props.children).toBe('بواسطة تطبيق طيبة');
  });

  it('shows the mark pill in the palette chip ink, and hides the pill when the mark is null', async () => {
    const shown = await renderUi(card(), { locale: 'ar' });

    expect(flatStyle(shown.getByTestId('ayah-share-card-mark').props.style).color).toBe(shareCardPalettes.green.chipInk);
    expect(shown.getByTestId('ayah-share-card-mark-row')).toBeOnTheScreen();

    const hidden = await renderUi(card({ mark: null }), { locale: 'ar' });
    expect(hidden.queryByTestId('ayah-share-card-mark', SHOWN)).toBeNull();
    expect(hidden.queryByTestId('ayah-share-card-mark-row', SHOWN)).toBeNull();
  });

  it('draws the divider under the ayat', async () => {
    const view = await renderUi(card({ palette: shareCardPalettes.black }), { locale: 'ar' });

    expect(view.getByTestId('ayah-share-card-divider')).toBeOnTheScreen();
  });

  it('draws the art layer behind the content', async () => {
    const view = await renderUi(card({ palette: shareCardPalettes.green }), { locale: 'ar' });

    expect(view.getByTestId('ayah-share-card-art', SHOWN)).toBeOnTheScreen();
  });

  it('draws a 1 pt stroke only on the light palettes that have one', async () => {
    const white = await renderUi(card({ palette: shareCardPalettes.white }), { locale: 'ar' });
    const whiteStyle = flatStyle(white.getByTestId('ayah-share-card').props.style);
    expect(whiteStyle.borderColor).toBe(shareCardPalettes.white.stroke);
    expect(whiteStyle.borderWidth).toBe(1);

    const green = await renderUi(card({ palette: shareCardPalettes.green }), { locale: 'ar' });
    expect(flatStyle(green.getByTestId('ayah-share-card').props.style).borderWidth).toBeUndefined();
  });

  it('scales every length with the width: at 540 points the caption is 15 and the text is half size', async () => {
    const view = await renderUi(card({ width: 540, fontSize: 58 }), { locale: 'ar' });

    expect(flatStyle(view.getByTestId('ayah-share-card-caption').props.style).fontSize).toBe(15);
    expect(flatStyle(view.getByTestId('ayah-share-card-text').props.style).fontSize).toBe(29);
    expect(flatStyle(view.getByTestId('ayah-share-card-text').props.style).lineHeight).toBeCloseTo(29 * 2.05);
  });

  it('draws the card at 1080 points at full image size', async () => {
    const view = await renderUi(card({ width: 1080, fontSize: 64 }), { locale: 'ar' });

    expect(flatStyle(view.getByTestId('ayah-share-card-caption').props.style).fontSize).toBe(30);
    expect(flatStyle(view.getByTestId('ayah-share-card-text').props.style).fontSize).toBe(64);
    expect(flatStyle(view.getByTestId('ayah-share-card').props.style).width).toBe(1080);
  });

  it('keeps the card at least 1350 image px tall, scaled to the width', async () => {
    const view = await renderUi(card({ width: 540 }), { locale: 'ar' });

    expect(flatStyle(view.getByTestId('ayah-share-card').props.style).minHeight).toBe(675);
  });

  it('uses the palette caption for the caption', async () => {
    const view = await renderUi(card({ palette: shareCardPalettes.black }), { locale: 'ar' });

    expect(flatStyle(view.getByTestId('ayah-share-card-caption').props.style).color).toBe(
      shareCardPalettes.black.caption,
    );
  });

  it('uses the Quran font for the ayat and the UI font for the caption', async () => {
    const view = await renderUi(card(), { locale: 'ar' });

    expect(flatStyle(view.getByTestId('ayah-share-card-text').props.style).fontFamily).toBe('AmiriQuran');
    expect(flatStyle(view.getByTestId('ayah-share-card-caption').props.style).fontFamily).toBe(
      'IBMPlexSansArabic-Medium',
    );
  });

  it('draws the green card with the player gradient: 138 degrees from 0% to 71%', async () => {
    const view = await renderUi(card({ palette: shareCardPalettes.green }), { locale: 'ar' });
    const style = flatStyle(view.getByTestId('ayah-share-card').props.style);

    expect(style.backgroundColor).toBe('#2c6a57');
    expect(style.backgroundImage).toBe('linear-gradient(138deg, #2c6a57 0%, #112c25 71%)');
  });

  it('draws the peach card with a 160 degree gradient between its two colours', async () => {
    const view = await renderUi(card({ palette: shareCardPalettes.peach }), { locale: 'ar' });
    const style = flatStyle(view.getByTestId('ayah-share-card').props.style);

    expect(style.backgroundColor).toBe('#f4c3a4');
    expect(style.backgroundImage).toBe('linear-gradient(160deg, #f4c3a4 0%, #e08f69 100%)');
  });

  it('sets the caption and the ayat direction', async () => {
    const view = await renderUi(card({ captionDirection: 'ltr' }), { locale: 'en' });

    expect(flatStyle(view.getByTestId('ayah-share-card-caption').props.style).writingDirection).toBe('ltr');
    expect(flatStyle(view.getByTestId('ayah-share-card-text').props.style).writingDirection).toBe('rtl');
  });

  it('is an image to assistive technology, with the label from props', async () => {
    const view = await renderUi(card({ accessibilityLabel: 'الفاتحة · الآية ١' }), { locale: 'ar' });

    expect(view.getByRole('image', { name: 'الفاتحة · الآية ١' })).toBeOnTheScreen();
  });

  it('keeps the card square-cornered', async () => {
    const view = await renderUi(card(), { locale: 'ar' });

    expect(flatStyle(view.getByTestId('ayah-share-card').props.style).borderRadius).toBeUndefined();
  });
});
