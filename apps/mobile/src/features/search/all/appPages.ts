import { normalizeWithMap } from './normalizedText';
import { containsEveryWord } from './wordMatch';

/** The app's own screens a search can open (ADR 0159 §2). `wordsKey` is an i18n key: the words a person might type. */
export type AppPage = {
  id: string;
  titleKey: string;
  href: string;
  wordsKey: string;
};

/**
 * The pages of «الكل», in the order of the Menu. `href` is the route, copied from `MenuScreen.tsx` and the route helpers.
 * Listen opens its own tab in a wide window; `LISTEN_HREF` is replaced by the caller.
 */
export const LISTEN_HREF = '/listen';

export const APP_PAGES: readonly AppPage[] = [
  { id: 'qibla', titleKey: 'menu.qibla.title', href: '/salah/qibla', wordsKey: 'search.pages.qibla' },
  { id: 'prayerTimes', titleKey: 'salah.title', href: '/salah', wordsKey: 'search.pages.prayerTimes' },
  { id: 'azkar', titleKey: 'menu.azkar.title', href: '/azkar', wordsKey: 'search.pages.azkar' },
  { id: 'duas', titleKey: 'duas.menu.title', href: '/duas', wordsKey: 'search.pages.duas' },
  { id: 'tasbih', titleKey: 'menu.sibha.title', href: '/sibha', wordsKey: 'search.pages.tasbih' },
  { id: 'hadith', titleKey: 'hadith.menu.title', href: '/hadith', wordsKey: 'search.pages.hadith' },
  { id: 'names', titleKey: 'names.menu.title', href: '/asmaa', wordsKey: 'search.pages.names' },
  { id: 'seerah', titleKey: 'seerah.menu.title', href: '/seerah', wordsKey: 'search.pages.seerah' },
  { id: 'prayerGuide', titleKey: 'menu.prayerGuide.title', href: '/prayer-guide', wordsKey: 'search.pages.prayerGuide' },
  { id: 'hajj', titleKey: 'menu.hajjGuide.title', href: '/worship-guide/hajj', wordsKey: 'search.pages.hajj' },
  { id: 'umrah', titleKey: 'menu.umrahGuide.title', href: '/worship-guide/umrah', wordsKey: 'search.pages.umrah' },
  { id: 'fasting', titleKey: 'menu.siyamGuide.title', href: '/worship-guide/siyam', wordsKey: 'search.pages.fasting' },
  { id: 'zakat', titleKey: 'menu.zakat.title', href: '/zakat', wordsKey: 'search.pages.zakat' },
  { id: 'zakatFitr', titleKey: 'menu.zakatFitr.title', href: '/zakat-fitr', wordsKey: 'search.pages.zakatFitr' },
  { id: 'khatma', titleKey: 'menu.khatma.title', href: '/khatma', wordsKey: 'search.pages.khatma' },
  { id: 'reminders', titleKey: 'menu.reminders.title', href: '/reminders', wordsKey: 'search.pages.reminders' },
  { id: 'hijri', titleKey: 'hijri.menu.title', href: '/hijri', wordsKey: 'search.pages.hijri' },
  { id: 'moon', titleKey: 'moon.menu.title', href: '/moon', wordsKey: 'search.pages.moon' },
  { id: 'mosques', titleKey: 'menu.mosques.title', href: '/mosques', wordsKey: 'search.pages.mosques' },
  { id: 'quiz', titleKey: 'quiz.menu.title', href: '/quiz', wordsKey: 'search.pages.quiz' },
  { id: 'rewards', titleKey: 'rewards.screen.menu', href: '/rewards', wordsKey: 'search.pages.rewards' },
  { id: 'muhasaba', titleKey: 'muhasaba.title', href: '/muhasaba', wordsKey: 'search.pages.muhasaba' },
  { id: 'listen', titleKey: 'menu.listen.title', href: LISTEN_HREF, wordsKey: 'search.pages.listen' },
  { id: 'downloads', titleKey: 'azkar.downloads.title', href: '/azkar/downloads', wordsKey: 'search.pages.downloads' },
  { id: 'widgets', titleKey: 'widgetsHelp.title', href: '/settings/widgets', wordsKey: 'search.pages.widgets' },
  { id: 'settings', titleKey: 'menu.settings.title', href: '/settings', wordsKey: 'search.pages.settings' },
  { id: 'sources', titleKey: 'menu.sources.title', href: '/settings/sources', wordsKey: 'search.pages.sources' },
  { id: 'suggestions', titleKey: 'suggest.title', href: '/settings/suggest', wordsKey: 'search.pages.suggestions' },
];

export type AppPageHit = { id: string; title: string; href: string };

/**
 * The pages that match every query word, by title or by the page's words, in the Menu's order (ADR 0159 §2). A word matches
 * by its start, with the same forms as the rest of the search.
 */
export function searchAppPages(
  tokens: readonly string[],
  t: (key: string) => string,
  limit: number,
  pages: readonly AppPage[] = APP_PAGES,
): AppPageHit[] {
  if (tokens.length === 0 || limit <= 0) {
    return [];
  }
  const hits: AppPageHit[] = [];
  for (const page of pages) {
    const title = t(page.titleKey);
    const form = normalizeWithMap(`${title} ${t(page.wordsKey)}`);
    if (containsEveryWord(form, tokens)) {
      hits.push({ id: page.id, title, href: page.href });
      if (hits.length >= limit) {
        break;
      }
    }
  }
  return hits;
}
