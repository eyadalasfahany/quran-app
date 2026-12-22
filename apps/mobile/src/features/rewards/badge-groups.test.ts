import { BADGE_FAMILIES } from './data/catalog-types';
import { BADGE_GROUP_IDS, groupOfFamily } from './badge-groups';
import { BADGE_GROUPS } from './state/contract';

it('maps every family to the group that lists it', () => {
  for (const family of BADGE_FAMILIES) {
    const group = groupOfFamily(family);
    expect(BADGE_GROUPS[group]).toContain(family);
  }
});

it('lists the groups in the order of the filter chips', () => {
  expect(BADGE_GROUP_IDS).toEqual(['quran', 'streaks', 'azkar', 'hadith', 'seerah', 'occasions', 'explore']);
});
