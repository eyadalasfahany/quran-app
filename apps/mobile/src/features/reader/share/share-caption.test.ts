import type { TFunction } from 'i18next';

import { i18n } from '@/core/i18n/i18n';

import { shareCaption } from './share-caption';

async function tFor(locale: 'ar' | 'en'): Promise<TFunction> {
  await i18n.changeLanguage(locale);
  return i18n.getFixedT(locale);
}

describe('shareCaption', () => {
  afterEach(async () => {
    await i18n.changeLanguage('ar');
  });

  it('writes a single ayah in Arabic with Arabic digits', async () => {
    const t = await tFor('ar');
    expect(shareCaption(t, 'آل عمران', { start: 13, end: 13 }, 'ar')).toBe('آل عمران · الآية ١٣');
  });

  it('writes a range in Arabic with Arabic digits', async () => {
    const t = await tFor('ar');
    expect(shareCaption(t, 'آل عمران', { start: 13, end: 14 }, 'ar')).toBe('آل عمران · الآيات ١٣–١٤');
  });

  it('writes a single ayah in English', async () => {
    const t = await tFor('en');
    expect(shareCaption(t, 'Aal-i-Imraan', { start: 13, end: 13 }, 'en')).toBe('Aal-i-Imraan · Ayah 13');
  });

  it('writes a range in English', async () => {
    const t = await tFor('en');
    expect(shareCaption(t, 'Aal-i-Imraan', { start: 13, end: 14 }, 'en')).toBe('Aal-i-Imraan · Ayat 13–14');
  });
});
