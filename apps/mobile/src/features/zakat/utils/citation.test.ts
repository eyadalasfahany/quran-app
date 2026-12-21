import type { TFunction } from 'i18next';

import { citationText } from './citation';

const t = ((key: string, options: Record<string, string> = {}) => `${key}|${Object.values(options).join(',')}`) as unknown as TFunction;

describe('citationText', () => {
  it('formats a book citation with its volume and page', () => {
    expect(citationText({ book: 'zuhayli', volume: 3, page: 1830 }, t, 'ar')).toBe('zakat.cite.book|١٨٣٠,٣');
  });

  it('formats a fatwa by its number', () => {
    expect(citationText({ book: 'daralifta', fatwa: 8848, url: 'https://example.test' }, t, 'en')).toBe(
      'zakat.cite.fatwa|8848',
    );
  });

  it('gives null when a rule has no citation', () => {
    expect(citationText(undefined, t, 'ar')).toBeNull();
  });
});
