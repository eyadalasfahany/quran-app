import { shareCardPalettes } from '@quran/design-tokens';
import { Children, type ReactElement } from 'react';
import { quranGlyphs } from '@/shared/ui/quran-glyphs';

import { flatStyle, renderUi } from '../../../../../jest/render-ui';
import { LOGO_RADIUS, SHARE_SHAPE_SPECS } from '../ayah-image-fit';
import { ayahImageParts, ayahImageText } from '../ayah-image-text';

import appLogo from '../../../../../assets/images/icon.png';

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
      palette={shareCardPalettes.green}
      showLogo
      parts={parts}
      shape="portrait"
      text={text}
      width={540}
      {...props}
    />
  );
}

// The text a node draws, read through nested Texts and the ornament wrappers.
function textOf(node: unknown): string {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return '';
  }
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(textOf).join('');
  }
  return textOf((node as ReactElement<{ children?: unknown }>).props.children);
}

describe('AyahShareCard', () => {
  it('renders the ayat exactly as stored, byte for byte, with the markers in between', async () => {
    const view = await renderUi(card(), { locale: 'ar' });

    // The drawn text is the glyph map of the stored text (ADR 0142); the label stays the stored text.
    expect(textOf(view.getByTestId('ayah-share-card-text').props.children)).toBe(quranGlyphs(text));
    expect(view.getByTestId('ayah-share-card-text').props.accessibilityLabel).toBe(text);
  });

  it('keeps each ayah text as its own child, unchanged', async () => {
    const view = await renderUi(card(), { locale: 'ar' });
    const children = Children.toArray(view.getByTestId('ayah-share-card-text').props.children);

    expect(children[0]).toBe(quranGlyphs(basmala));
    expect(children).toContain(quranGlyphs(second));
  });

  it('draws each marker in the palette accent colour', async () => {
    const view = await renderUi(card({ palette: shareCardPalettes.white }), { locale: 'ar' });
    // The marker's ornament run sits in a nested Text; the accent is on the marker Text around it.
    const accented = ['﴿١﴾', '﴿٢﴾'].map((marker) => flatStyle(view.getByText(marker).parent?.props.style).color);

    expect(accented).toEqual([shareCardPalettes.white.accent, shareCardPalettes.white.accent]);
  });

  it('draws the ayat in the palette ink, not the accent', async () => {
    const view = await renderUi(card(), { locale: 'ar' });

    expect(flatStyle(view.getByTestId('ayah-share-card-text').props.style).color).toBe(shareCardPalettes.green.ink);
  });

  it('renders the caption and the Taybah logo', async () => {
    const view = await renderUi(card(), { locale: 'ar' });
    const logo = view.getByTestId('ayah-share-card-mark', SHOWN);

    expect(view.getByTestId('ayah-share-card-caption').props.children).toBe('الفاتحة · الآية ١');
    expect(logo.props.source).toBe(appLogo);
    expect(flatStyle(logo.props.style).width).toBe((SHARE_SHAPE_SPECS.portrait.logoSize * 540) / 1080);
    expect(flatStyle(logo.props.style).height).toBe((SHARE_SHAPE_SPECS.portrait.logoSize * 540) / 1080);
    expect(flatStyle(logo.props.style).borderRadius).toBeCloseTo(((SHARE_SHAPE_SPECS.portrait.logoSize * 540) / 1080) * LOGO_RADIUS);
  });

  it('shows the logo in Arabic and English, and hides it when the switch is off', async () => {
    const arabic = await renderUi(card(), { locale: 'ar' });
    const english = await renderUi(card({ captionDirection: 'ltr' }), { locale: 'en' });

    expect(arabic.getByTestId('ayah-share-card-mark-row', SHOWN)).toBeTruthy();
    expect(english.getByTestId('ayah-share-card-mark', SHOWN).props.source).toBe(appLogo);

    const hidden = await renderUi(card({ showLogo: false }), { locale: 'ar' });
    expect(hidden.queryByTestId('ayah-share-card-mark', SHOWN)).toBeNull();
    expect(hidden.queryByTestId('ayah-share-card-mark-row', SHOWN)).toBeNull();
  });

  it.each([
    ['portrait', 540, 960],
    ['landscape', 960, 540],
  ] as const)('is at least the whole %s image, and grows rather than cut the ayat', async (shape, width, height) => {
    const view = await renderUi(card({ shape, width }), { locale: 'ar' });
    const style = flatStyle(view.getByTestId('ayah-share-card').props.style);

    expect(style.width).toBe(width);
    expect(style.minHeight).toBe(height);
    expect(style.height).toBeUndefined();
    expect(style.maxHeight).toBeUndefined();
  });

  it.each(['portrait', 'landscape'] as const)('starts the ayat below the logo in the %s image', async (shape) => {
    const { logoSize, logoTop, width } = SHARE_SHAPE_SPECS[shape];
    const view = await renderUi(card({ shape, width }), { locale: 'ar' });

    expect(flatStyle(view.getByTestId('ayah-share-card').props.style).paddingTop).toBeGreaterThan(logoTop + logoSize);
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

  it('uses the palette caption for the caption', async () => {
    const view = await renderUi(card({ palette: shareCardPalettes.black }), { locale: 'ar' });

    expect(flatStyle(view.getByTestId('ayah-share-card-caption').props.style).color).toBe(
      shareCardPalettes.black.caption,
    );
  });

  it('uses the Quran font for the ayat and the UI font for the caption', async () => {
    const view = await renderUi(card(), { locale: 'ar' });

    expect(flatStyle(view.getByTestId('ayah-share-card-text').props.style).fontFamily).toBe('KFGQPCHafs');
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
