import { screen } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';

import { BookmarkKindTabs } from './BookmarkKindTabs';

describe('BookmarkKindTabs count line', () => {
  it.each(locales)('shows the count at the end of the row (%s)', async (locale) => {
    const view = await renderUi(<BookmarkKindTabs count={5} onChange={() => undefined} value="quran" />, { locale });
    expect(view.getByTestId('my-quran-bookmark-kinds-count')).toBeOnTheScreen();
    expect(screen.getByText(locale === 'ar' ? '٥ علامات' : '5 bookmarks')).toBeTruthy();
  });

  it('draws no count when none is given (the hadith kind)', async () => {
    const view = await renderUi(<BookmarkKindTabs onChange={() => undefined} value="hadith" />);
    expect(view.queryByTestId('my-quran-bookmark-kinds-count')).toBeNull();
  });

  it('shows the zero count in words, not a bare zero', async () => {
    await renderUi(<BookmarkKindTabs count={0} onChange={() => undefined} value="quran" />);
    expect(screen.getByText('لا علامات')).toBeTruthy();
  });

  it('draws the selected kind with the brand border and the other with the card stroke in dark mode', async () => {
    await renderUi(<BookmarkKindTabs onChange={() => undefined} value="quran" />, { theme: 'dark' });
    const dark = themes.dark.colors;
    expect(flatStyle(screen.getByRole('radio', { name: 'القرآن' }).props.style).borderColor).toBe(dark.brand);
    expect(flatStyle(screen.getByRole('radio', { name: 'الحديث' }).props.style).borderColor).toBe(dark.cardStroke);
  });
});
