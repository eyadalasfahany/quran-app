import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import type { TFunction } from 'i18next';

import { formatNumber, i18n } from '@/core/i18n';

import { badgeTitle } from '../badge-copy';
import { fixtureContentFacts } from './__fixtures__/rewards-fixtures';
import { reportedBadgeId } from './badge-report-id';
import { catalogFor } from './catalog';
import { SEERAH_ERAS, type BadgeDef } from './catalog-types';

/**
 * The API counts how many readers earned each badge (ADR 0137) and accepts only the badges in this list. It is written
 * from the catalog: after changing a badge, run this test with UPDATE_BADGE_LIST=1 and commit the file. The synthetic
 * content has every surah, juz and hizb by number, so the ids are the real ones; its surah names are not, so a surah is
 * listed by its number. Dhikr badges are listed once per count, without the dhikr.
 */
const LIST = resolve(__dirname, '../../../../../api/resources/usage/badges.json');

function namesOf(def: BadgeDef): { ar: string; en: string } {
  if (def.family === 'surah') {
    const number = Number(def.id.split('.')[1]);
    return { ar: `السورة رقم ${formatNumber(number, 'ar')}`, en: `Surah number ${number}` };
  }
  if (def.family === 'dhikr') {
    const count = def.text.count ?? 0;
    return { ar: `ذكر واحد: ${formatNumber(count, 'ar')} مرة`, en: `One dhikr: ${formatNumber(count, 'en')} times` };
  }
  if (def.id === 'seerah.places') {
    // The app's title counts the installed places; the list has no content to count.
    return { ar: 'كل مواضع السيرة على الخريطة', en: 'Every Seerah place on the map' };
  }
  return {
    ar: badgeTitle(i18n.getFixedT('ar') as unknown as TFunction, 'ar', def),
    en: badgeTitle(i18n.getFixedT('en') as unknown as TFunction, 'en', def),
  };
}

describe('the badge list the API reads', () => {
  it('matches the catalog: every badge, its tier and its two names', () => {
    const catalog = catalogFor({ ...fixtureContentFacts(), seerahEras: [...SEERAH_ERAS], seerahPlaceCount: 1 });
    const byId = new Map(
      catalog.map((def) => {
        const id = reportedBadgeId(def.id);
        return [id, { id, tier: def.tier, ...namesOf(def) }] as const;
      }),
    );
    const text = `[\n${[...byId.values()].map((badge) => `  ${JSON.stringify(badge)}`).join(',\n')}\n]\n`;
    if (process.env.UPDATE_BADGE_LIST === '1') {
      writeFileSync(LIST, text);
    }
    expect(readFileSync(LIST, 'utf8')).toBe(text);
  });

  it('never names the dhikr', () => {
    expect(reportedBadgeId('dhikr.ITEM-0133.1000')).toBe('dhikr.1000');
    expect(reportedBadgeId('dhikr.a.b.100')).toBe('dhikr.100');
    expect(reportedBadgeId('surah.2')).toBe('surah.2');
  });
});
