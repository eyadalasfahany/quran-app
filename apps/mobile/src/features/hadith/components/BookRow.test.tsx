import { screen } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { press } from '../../../../jest/azkar-ui-fixtures';
import { physicalSides } from '../../../../jest/hadith-ui-fixtures';
import { themes } from '@/core/theme';

import { BookRow } from './BookRow';

const TEST_ID = 'book-row';
const TITLE = '[اسم الكتاب]';
const BOOK = { bookNumber: '1', titleAr: TITLE, titleEn: '[Book name]', hadithCount: 123 };

function renderRow(
  props: Partial<Parameters<typeof BookRow>[0]> = {},
  options: { locale?: 'ar' | 'en'; theme?: 'light' | 'sepia' | 'dark' } = {},
) {
  const onPress = jest.fn();
  return { onPress, view: renderUi(<BookRow book={BOOK} onPress={onPress} {...props} />, options) };
}

describe('BookRow', () => {
  it.each(locales)('renders in Arabic and English (%s)', async (locale) => {
    await renderRow({}, { locale }).view;
    expect(screen.getByText(locale === 'ar' ? TITLE : '[Book name]')).toBeOnTheScreen();
  });

  it('shows the number badge, title, count and chevron in the list', async () => {
    await renderRow().view;
    expect(screen.getByTestId(`${TEST_ID}-number`, { includeHiddenElements: true })).toHaveTextContent('١');
    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(screen.getByText('١٢٣ حديثًا')).toBeOnTheScreen();
    expect(screen.getByTestId(`${TEST_ID}-chevron`, { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('draws no chevron in the grid', async () => {
    await renderRow({ mode: 'grid' }).view;
    expect(screen.queryByTestId(`${TEST_ID}-chevron`, { includeHiddenElements: true })).toBeNull();
  });

  it('shows «كتاب n» when untitled', async () => {
    await renderRow({ book: { ...BOOK, titleAr: null } }).view;
    expect(screen.getByText('كتاب ١')).toBeOnTheScreen();
  });

  it('reports its name and count as one button label', async () => {
    await renderRow().view;
    expect(screen.getByRole('button', { name: `${TITLE}, ١٢٣ حديثًا` })).toBeOnTheScreen();
  });

  it('calls onPress when pressed', async () => {
    const { onPress, view } = renderRow();
    await view;
    await press(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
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
    expect(rawColorLiteralsInFeature('src/features/hadith/components/BookRow.tsx')).toEqual([]);
  });
});
