import { formatNumber, i18n, type Locale } from '@/core/i18n';

// The whole-phrase plural keys the dashboard uses instead of «number + noun» (Arabic agreement: one, two, few, many).
async function say(locale: Locale, key: string, count: number): Promise<string> {
  await i18n.changeLanguage(locale);
  // A dynamic key: the typed overload cannot take it, so the call is cast to the plain form.
  const translate = i18n.t as unknown as (key: string, options: { count: number; formatted: string }) => string;
  return translate(key, { count, formatted: formatNumber(count, locale) });
}

describe('dashboard quantity copy', () => {
  it.each([
    [0, '٠ صفحة'],
    [1, 'صفحة واحدة'],
    [2, 'صفحتان'],
    [3, '٣ صفحات'],
    [11, '١١ صفحة'],
  ])('says %s pages in Arabic as «%s»', async (count, expected) => {
    expect(await say('ar', 'myQuran.dashboard.quantity.pages', count)).toBe(expected);
  });

  it.each([
    [1, '1 page'],
    [2, '2 pages'],
  ])('says %s pages in English as «%s»', async (count, expected) => {
    expect(await say('en', 'myQuran.dashboard.quantity.pages', count)).toBe(expected);
  });

  it.each([
    [1, 'صفحة واحدة'],
    [2, 'صفحتين'],
    [3, '٣ صفحات'],
  ])('uses the genitive form after «في» and «أكثر بـ» for %s pages as «%s»', async (count, expected) => {
    expect(await say('ar', 'myQuran.dashboard.quantityGenitive.pages', count)).toBe(expected);
  });

  it.each([
    [1, 'دقيقة واحدة'],
    [2, 'دقيقتان'],
    [3, '٣ دقائق'],
  ])('says %s minutes as «%s»', async (count, expected) => {
    expect(await say('ar', 'myQuran.dashboard.quantity.minutes', count)).toBe(expected);
  });

  it('uses the genitive for two minutes after «في»', async () => {
    expect(await say('ar', 'myQuran.dashboard.quantityGenitive.minutes', 2)).toBe('دقيقتين');
  });

  it('keeps the bare noun under a figure, so two pages does not repeat the number', async () => {
    expect(await say('ar', 'myQuran.dashboard.figure.pages', 2)).toBe('صفحات');
    expect(await say('ar', 'myQuran.dashboard.figure.minutesReading', 2)).toBe('دقائق قراءة');
    expect(await say('ar', 'myQuran.dashboard.figure.days', 2)).toBe('أيام');
  });

  it('says a streak of two days as the bare «أيام متتالية»', async () => {
    expect(await say('ar', 'myQuran.dashboard.today.streakUnit', 2)).toBe('أيام متتالية');
  });

  it('says a bookmark count in Arabic with the plural forms', async () => {
    expect(await say('ar', 'myQuran.bookmarkCount', 0)).toBe('لا علامات');
    expect(await say('ar', 'myQuran.bookmarkCount', 1)).toBe('علامة واحدة');
    expect(await say('ar', 'myQuran.bookmarkCount', 2)).toBe('علامتان');
    expect(await say('ar', 'myQuran.bookmarkCount', 5)).toBe('٥ علامات');
  });

  it('says the bookmark count in English', async () => {
    expect(await say('en', 'myQuran.bookmarkCount', 1)).toBe('1 bookmark');
    expect(await say('en', 'myQuran.bookmarkCount', 5)).toBe('5 bookmarks');
  });
});
