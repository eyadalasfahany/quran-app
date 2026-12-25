import { shareCardPalettes } from '@quran/design-tokens';

import { flatStyle, renderUi } from '../../../../../jest/render-ui';
import { ayahImageParts, ayahImageText } from '../ayah-image-text';

import { AyahShareCard, type AyahShareCardProps } from './AyahShareCard';

// FIXTURE placeholder text, not Quran text. A riwayah card is drawn in its face, as stored, with no Hafs glyph map.
const verses = [
  { verseNumber: 1, textUthmani: 'FIXTURE text 1' },
  { verseNumber: 2, textUthmani: 'FIXTURE text 2' },
];

function card(props: Partial<AyahShareCardProps> = {}) {
  return (
    <AyahShareCard
      caption="FIXTURE caption"
      captionDirection="ltr"
      fontSize={58}
      palette={shareCardPalettes.green}
      parts={ayahImageParts(verses)}
      showLogo={false}
      text={ayahImageText(verses)}
      width={540}
      shape="portrait"
      {...props}
    />
  );
}

describe('AyahShareCard with a riwayah face (ADR 0100)', () => {
  it('draws the text in the riwayah face', async () => {
    const view = await renderUi(card({ face: 'KFGQPCShubah' }));
    expect(flatStyle(view.getByTestId('ayah-share-card-text').props.style).fontFamily).toBe('KFGQPCShubah');
  });

  it('keeps the Hafs font when no face is given', async () => {
    const view = await renderUi(card());
    expect(flatStyle(view.getByTestId('ayah-share-card-text').props.style).fontFamily).not.toBe('KFGQPCShubah');
  });

  it('labels the text with the riwayah paragraph exactly as built', async () => {
    const view = await renderUi(card({ face: 'KFGQPCWarsh' }));
    expect(view.getByTestId('ayah-share-card-text').props.accessibilityLabel).toBe('FIXTURE text 1 ﴿١﴾ FIXTURE text 2 ﴿٢﴾');
  });
});
