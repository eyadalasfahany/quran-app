import ar from '@/core/i18n/locales/ar.json';

import { APP_PAGES, LISTEN_HREF, searchAppPages } from './appPages';
import { queryWords } from './normalizedText';

const lookup = (key: string): string => {
  const value = key.split('.').reduce<unknown>((node, part) => (typeof node === 'object' && node !== null ? (node as Record<string, unknown>)[part] : undefined), ar);
  return typeof value === 'string' ? value : key;
};

describe('app pages', () => {
  it('lists about the Menu’s pages, once each', () => {
    expect(APP_PAGES.length).toBeGreaterThanOrEqual(25);
    expect(new Set(APP_PAGES.map((page) => page.id)).size).toBe(APP_PAGES.length);
  });

  it('has a title and words in the language for every page', () => {
    for (const page of APP_PAGES) {
      expect(lookup(page.titleKey)).not.toBe(page.titleKey);
      expect(lookup(page.wordsKey)).not.toBe(page.wordsKey);
    }
  });

  it('gives each page a route that starts with a slash', () => {
    for (const page of APP_PAGES) {
      expect(page.href.startsWith('/')).toBe(true);
    }
    expect(APP_PAGES.find((page) => page.id === 'listen')?.href).toBe(LISTEN_HREF);
  });

  it('finds a page by its title, and by a word of its words, from the start of a word', () => {
    const qibla = searchAppPages(queryWords('القبلة'), lookup, 5);
    expect(qibla.map((hit) => hit.id)).toContain('qibla');
    expect(searchAppPages(queryWords('الزكاة'), lookup, 5).map((hit) => hit.id)).toContain('zakat');
  });

  it('keeps the menu order and the limit', () => {
    const hits = searchAppPages(queryWords('ال'), lookup, 2);
    expect(hits.length).toBeLessThanOrEqual(2);
    expect(searchAppPages([], lookup, 5)).toEqual([]);
  });

  it('matches every word of the query', () => {
    expect(searchAppPages(queryWords('القبلة زكاة'), lookup, 5)).toEqual([]);
  });
});
