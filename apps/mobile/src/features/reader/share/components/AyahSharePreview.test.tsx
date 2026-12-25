import { shareCardPalettes } from '@quran/design-tokens';
import { act, fireEvent } from '@testing-library/react-native';

import { flatStyle, renderUi } from '../../../../../jest/render-ui';

import { AyahSharePreview } from './AyahSharePreview';

const cardProps = {
  caption: 'الفاتحة · الآية ١',
  captionDirection: 'rtl' as const,
  fontSize: 58,
  shape: 'portrait' as const,
  showLogo: false,
  palette: shareCardPalettes.green,
  text: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ﴿١﴾',
  parts: [{ text: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', marker: '﴿١﴾' }],
  testID: 'preview-card',
};

// Card height ÷ width. 1.25 (4:5) lets a box be bound by either its width or its height in these tests.
const ASPECT = 1.25;

function layout(width: number, height: number) {
  return { nativeEvent: { layout: { height, width, x: 0, y: 0 } } };
}

async function renderPreview(boxWidth: number, boxHeight: number, height: number) {
  const view = await renderUi(
    <AyahSharePreview aspect={ASPECT} cardProps={cardProps} height={height} label="معاينة الصورة: الفاتحة · الآية ١" />,
    { locale: 'ar' },
  );
  await act(async () => {
    fireEvent(view.getByTestId('ayah-share-preview'), 'layout', layout(boxWidth, boxHeight));
  });
  return view;
}

describe('AyahSharePreview', () => {
  it('draws nothing inside the box until its width is known', async () => {
    const view = await renderUi(
      <AyahSharePreview aspect={ASPECT} cardProps={cardProps} height={400} label="preview" />,
      { locale: 'ar' },
    );

    expect(view.queryByTestId('preview-card')).toBeNull();
  });

  it('binds the card to the width when the box is wide for its height', async () => {
    // 300 wide, 800 tall: the width allows 300 - 24 = 276; the height allows (800 - 24) / 1.25 = 620.8.
    const view = await renderPreview(300, 800, 800);

    expect(flatStyle(view.getByTestId('preview-card', { includeHiddenElements: true }).props.style).width).toBe(276);
  });

  it('binds the card to the height when the box is short for its width', async () => {
    // 600 wide, 400 tall: the width allows 576; the height allows (400 - 24) / 1.25 = 300.8.
    const view = await renderPreview(600, 400, 400);

    expect(flatStyle(view.getByTestId('preview-card', { includeHiddenElements: true }).props.style).width).toBeCloseTo(300.8);
  });

  it('never gives the card a negative width', async () => {
    const view = await renderPreview(300, 10, 10);

    expect(flatStyle(view.getByTestId('preview-card', { includeHiddenElements: true }).props.style).width).toBe(0);
  });

  it('is one image to assistive technology, labelled, and hides the card inside it', async () => {
    const view = await renderPreview(300, 800, 800);

    expect(view.getByRole('image', { name: 'معاينة الصورة: الفاتحة · الآية ١' })).toBeOnTheScreen();
    // The card is an image too, but it sits inside the hidden layer, so only the box is listed.
    expect(view.getAllByRole('image')).toHaveLength(1);
  });

  it('has no box of its own, and the card is the width the box allows', async () => {
    const view = await renderPreview(300, 800, 800);
    const box = flatStyle(view.getByTestId('ayah-share-preview').props.style);
    const wrapper = flatStyle(view.getByTestId('preview-card', { includeHiddenElements: true }).props.style);

    expect(box.backgroundColor).toBeUndefined();
    expect(box.borderRadius).toBeUndefined();
    expect(wrapper.width).toBe(276);
  });
});
