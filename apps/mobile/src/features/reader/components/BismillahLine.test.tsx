import { themes } from '@/core/theme';
import { ORNATE_CLOSE, ORNATE_OPEN, quranText } from '@/shared/ui';
import { quranGlyphs } from '@/shared/ui/quran-glyphs';

import { openReaderTestContent } from '../../../../jest/reader-test-db';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { getChapter } from '../data/chapters';
import { BismillahLine } from './BismillahLine';

describe('BismillahLine', () => {
  it('renders chapter bismillah text byte for byte in the Reading Quran style', async () => {
    const { executor } = await openReaderTestContent();
    const cow = getChapter(executor, 2);
    expect(cow?.bismillahText).toBeTruthy();

    const view = await renderUi(<BismillahLine text={cow!.bismillahText!} testID="bismillah" />);
    const line = view.getByTestId('bismillah-text');

    const drawn = quranGlyphs(cow!.bismillahText!);
    expect(view.getByText(drawn).props.children).toBe(drawn);
    expect(line.props.accessibilityLabel).toBe(cow!.bismillahText);
    expect(line.props.allowFontScaling).toBe(false);
    expect(flatStyle(line.props.style)).toMatchObject({
      color: themes.light.colors.ink,
      fontFamily: quranText('quranReading').fontFamily,
      fontSize: quranText('quranReading').fontSize,
    });
  });

  it('sets the text between gold ornate parentheses', async () => {
    const view = await renderUi(<BismillahLine text="بِسْمِ ٱللَّهِ" testID="bismillah" />);

    // The ornament run sits in a nested Text in the ornament font; the gold ink is on the Text around it.
    expect(flatStyle(view.getByText(ORNATE_OPEN).parent?.props.style)).toMatchObject({ color: themes.light.colors.gold });
    expect(flatStyle(view.getByText(ORNATE_CLOSE).parent?.props.style)).toMatchObject({ color: themes.light.colors.gold });
    expect(flatStyle(view.getByText(ORNATE_OPEN).props.style).fontFamily).toBe('AmiriQuran');
    expect(flatStyle(view.getByText(ORNATE_CLOSE).props.style).fontFamily).toBe('AmiriQuran');
  });

  it('takes the Mushaf type size and the reader font scale', async () => {
    const view = await renderUi(
      <BismillahLine fontScale={1.4} testID="bismillah" text="بِسْمِ ٱللَّهِ" typeToken="quranMushaf" />,
    );

    expect(flatStyle(view.getByTestId('bismillah-text').props.style)).toMatchObject({
      fontSize: quranText('quranMushaf', 1.4).fontSize,
      lineHeight: quranText('quranMushaf', 1.4).lineHeight,
    });
  });

  it('is read as one text element, without the ornaments', async () => {
    const view = await renderUi(<BismillahLine text="بِسْمِ ٱللَّهِ" testID="bismillah" />);

    expect(view.getByTestId('bismillah').props.accessibilityRole).toBe('text');
    expect(view.getByTestId('bismillah-text').props.accessibilityLabel).toBe('بِسْمِ ٱللَّهِ');
  });

  it.each(locales)('centres Quran text (%s)', async (locale) => {
    const view = await renderUi(<BismillahLine text="بِسْمِ ٱللَّهِ" testID="bismillah" />, { locale });
    expect(flatStyle(view.getByTestId('bismillah-text').props.style)).toMatchObject({
      textAlign: 'center',
      writingDirection: 'rtl',
    });
  });

  it('uses theme tokens only', () => {
    expect(featureComponentLiterals('features/reader/components/BismillahLine.tsx')).toEqual([]);
  });
});
