import { BADGE_FAMILIES } from '../data/catalog-types';

import { BADGE_GROUPS } from './contract';

it('puts every badge family in exactly one group, so no badge is missing from the screen or shown twice', () => {
  const grouped = Object.values(BADGE_GROUPS).flat();
  expect([...grouped].sort()).toEqual([...BADGE_FAMILIES].sort());
});
