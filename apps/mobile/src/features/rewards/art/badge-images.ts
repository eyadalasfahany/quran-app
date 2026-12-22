import { Directory, Paths } from 'expo-file-system';

import { createCachedFiles } from '@/core/cache/cached-files';

import { BADGE_ARTS, BADGE_TIERS, type BadgeArt, type BadgeTier } from '../data/catalog-types';

export { BADGE_ARTS, BADGE_TIERS, type BadgeArt, type BadgeTier };

export type BadgeImageKey = `${BadgeArt}-${BadgeTier}`;

const DEFAULT_BASE_URL = 'https://audio.taybah-app.com/rewards/v1';

export function badgeImageKey(art: BadgeArt, tier: BadgeTier): BadgeImageKey {
  return `${art}-${tier}`;
}

/** Where a sculpture is served. `EXPO_PUBLIC_REWARDS_IMAGES_URL` points a dev build at a local copy. */
export function badgeImageUrl(art: BadgeArt, tier: BadgeTier): string {
  return badgeUrlForKey(badgeImageKey(art, tier));
}

function badgeUrlForKey(key: BadgeImageKey): string {
  const base = (process.env.EXPO_PUBLIC_REWARDS_IMAGES_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
  return `${base}/${key}.webp`;
}

const images = createCachedFiles<BadgeImageKey>({
  directory: () => new Directory(Paths.cache, 'rewards', 'v1'),
  fileName: (key) => `${key}.webp`,
  url: badgeUrlForKey,
  maxConcurrent: 4,
});

/** The sculpture's local URI when it is already on the device, else null. Never downloads. */
export function cachedBadgeImage(art: BadgeArt, tier: BadgeTier): string | null {
  return images.cachedUri(badgeImageKey(art, tier));
}

/** The sculpture's local URI, downloading it first when needed (at most four downloads at once). */
export function ensureBadgeImage(art: BadgeArt, tier: BadgeTier): Promise<string> {
  return images.ensure(badgeImageKey(art, tier));
}
