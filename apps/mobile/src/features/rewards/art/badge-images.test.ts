import { fileSize, nthDownload, putFile, resetFakeFiles } from '@/core/cache/cache-fake-file-system';

import {
  BADGE_ARTS,
  BADGE_TIERS,
  badgeImageKey,
  badgeImageUrl,
  cachedBadgeImage,
  ensureBadgeImage,
  type BadgeArt,
  type BadgeTier,
} from './badge-images';

jest.mock('expo-file-system', () => jest.requireActual<typeof import('@/core/cache/cache-fake-file-system')>('@/core/cache/cache-fake-file-system'));

const DEFAULT_BASE = 'https://audio.taybah-app.com/rewards/v1';
const flush = () => new Promise((resolve) => setImmediate(resolve));
const everyBadge: [BadgeArt, BadgeTier][] = BADGE_ARTS.flatMap((art) => BADGE_TIERS.map((tier) => [art, tier] as [BadgeArt, BadgeTier]));

describe('badge images', () => {
  const saved = process.env.EXPO_PUBLIC_REWARDS_IMAGES_URL;

  beforeEach(() => {
    resetFakeFiles();
    delete process.env.EXPO_PUBLIC_REWARDS_IMAGES_URL;
  });

  afterAll(() => {
    if (saved === undefined) {
      delete process.env.EXPO_PUBLIC_REWARDS_IMAGES_URL;
    } else {
      process.env.EXPO_PUBLIC_REWARDS_IMAGES_URL = saved;
    }
  });

  it('declares twenty arts and four tiers, which make eighty sculptures', () => {
    expect(BADGE_ARTS).toHaveLength(20);
    expect(BADGE_TIERS).toEqual(['bronze', 'silver', 'gold', 'platinum']);
    expect(everyBadge).toHaveLength(80);
  });

  it.each(everyBadge)('serves %s at %s from the rewards folder as a webp', (art, tier) => {
    expect(badgeImageUrl(art, tier)).toBe(`${DEFAULT_BASE}/${art}-${tier}.webp`);
    expect(badgeImageKey(art, tier)).toBe(`${art}-${tier}`);
  });

  it('points a dev build at a local copy through the environment, without a trailing slash', () => {
    process.env.EXPO_PUBLIC_REWARDS_IMAGES_URL = 'http://localhost:9000/rewards/';

    expect(badgeImageUrl('mushaf', 'gold')).toBe('http://localhost:9000/rewards/mushaf-gold.webp');
  });

  it('reports a sculpture as cached only once its file is on the device', () => {
    expect(cachedBadgeImage('mushaf', 'bronze')).toBeNull();

    putFile('file:///cache/rewards/v1/mushaf-bronze.webp', 2048);
    expect(cachedBadgeImage('mushaf', 'bronze')).toBe('file:///cache/rewards/v1/mushaf-bronze.webp');
  });

  it('downloads a sculpture into the cache folder when it is not there', async () => {
    const result = ensureBadgeImage('khatma', 'silver');
    await flush();

    expect(nthDownload(0)).toMatchObject({
      url: `${DEFAULT_BASE}/khatma-silver.webp`,
      destination: 'file:///cache/rewards/v1/khatma-silver.webp.part',
    });
    nthDownload(0).complete(4096);

    await expect(result).resolves.toBe('file:///cache/rewards/v1/khatma-silver.webp');
    expect(fileSize('file:///cache/rewards/v1/khatma-silver.webp')).toBe(4096);
  });
});
