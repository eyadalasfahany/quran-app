import { screen } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { press } from '../../../../jest/azkar-ui-fixtures';
import { physicalSides } from '../../../../jest/hadith-ui-fixtures';
import { themes } from '@/core/theme';

import { ChapterRow } from './ChapterRow';

const TEST_ID = 'chapter-row';
const TITLE = '[اسم الباب]';
const CHAPTER: { chapterNumber: number; titleAr: string | null; hadithCount: number } = { chapterNumber: 1, titleAr: TITLE, hadithCount: 24 };

function renderRow(chapter: Partial<typeof CHAPTER> = {}, options: { locale?: 'ar' | 'en'; theme?: 'light' | 'sepia' | 'dark' } = {}) {
  const onPress = jest.fn();
  return { onPress, view: renderUi(<ChapterRow chapter={{ ...CHAPTER, ...chapter }} onPress={onPress} />, options) };
}

describe('ChapterRow', () => {
  it.each(locales)('renders the title in %s', async (locale) => {
    await renderRow({}, { locale }).view;
    expect(screen.getByText(TITLE)).toBeOnTheScreen();
  });

  it('shows the arch number, the count and a chevron', async () => {
    await renderRow().view;
    expect(screen.getByTestId(`${TEST_ID}-number`, { includeHiddenElements: true })).toHaveTextContent('١');
    expect(screen.getByText('٢٤ حديثًا')).toBeOnTheScreen();
    expect(screen.getByTestId(`${TEST_ID}-chevron`, { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('never cuts a long title: no line limit', async () => {
    const long = 'عنوان طويل '.repeat(12);
    await renderRow({ titleAr: long }).view;
    expect(screen.getByText(long.trim()).props.numberOfLines).toBeUndefined();
  });

  it('shows «باب n» when untitled', async () => {
    await renderRow({ titleAr: null, chapterNumber: 3 }).view;
    expect(screen.getByText('باب ٣')).toBeOnTheScreen();
  });

  it('calls onPress when pressed', async () => {
    const { onPress, view } = renderRow();
    await view;
    await press(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('exposes its role and a full label', async () => {
    await renderRow().view;
    expect(screen.getByRole('button', { name: `${TITLE}, ٢٤ حديثًا` })).toBeOnTheScreen();
  });

  it('is a v2 card: radius 24 with a cardStroke hairline', async () => {
    await renderRow().view;
    const style = flatStyle(screen.getByTestId(TEST_ID).props.style);
    expect(style).toMatchObject({ borderRadius: 24, borderWidth: 1 });
    expect(style.borderColor).toBe(themes.light.colors.cardStroke);
  });

  it('uses start and end, never left and right', async () => {
    await renderRow().view;
    expect(physicalSides(flatStyle(screen.getByTestId(TEST_ID).props.style))).toEqual([]);
  });

  it.each(['light', 'sepia', 'dark'] as const)('reads its colours from the theme (%s)', async (theme) => {
    await renderRow({}, { theme }).view;
    expect(flatStyle(screen.getByTestId(TEST_ID).props.style).backgroundColor).toBe(themes[theme].colors.surfaceRaised);
  });

  it('has no raw colour literal', () => {
    expect(rawColorLiteralsInFeature('src/features/hadith/components/ChapterRow.tsx')).toEqual([]);
  });
});
