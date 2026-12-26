import { Directory, Paths } from 'expo-file-system';

import { createRemoteImageCache } from '@/core/files/remote-image-cache';

/**
 * The guide's illustrations (ADR 0101): the developer's drawings, prepared by tools/prayer-guide/prepare_images.py into
 * single-colour WebPs (darkness = opacity) and served from R2. Each is downloaded once and kept on the device, so the
 * guide works offline after its first open. The ids are the `sketch` values in steps.ts.
 */
export const GUIDE_IMAGE_IDS = [
  'takbir',
  'qiyam',
  'ruku',
  'itidal',
  'sujood',
  'julus',
  'tashahhud',
  'seated',
  'taslim-right',
  'taslim-left',
  'wudu-niyyah',
  'wudu-hands',
  'wudu-mouth',
  'wudu-nose',
  'wudu-face',
  'wudu-arms',
  'wudu-head',
  'wudu-ears',
  'wudu-feet',
] as const;

export type GuideImageId = (typeof GUIDE_IMAGE_IDS)[number];

const DEFAULT_BASE_URL = 'https://audio.taybah-app.com/guide/v1';

const cache = createRemoteImageCache({
  // `EXPO_PUBLIC_PRAYER_GUIDE_IMAGES_URL` points a dev build at a local copy; it is read on each call.
  baseUrl: () => process.env.EXPO_PUBLIC_PRAYER_GUIDE_IMAGES_URL || DEFAULT_BASE_URL,
  directory: () => new Directory(Paths.document, 'prayer-guide', 'v1'),
});

/** Where an illustration is served. `EXPO_PUBLIC_PRAYER_GUIDE_IMAGES_URL` points a dev build at a local copy. */
export function guideImageUrl(id: GuideImageId): string {
  return cache.url(`${id}.webp`);
}

/** The illustration's local file URI when it has been downloaded, else null. */
export function cachedGuideImage(id: GuideImageId): string | null {
  return cache.cached(`${id}.webp`);
}

/**
 * The illustration's local URI, downloading it first when needed. The download lands in a `.part` file and is moved
 * into place only when complete, so a dropped connection never leaves a half image. Concurrent calls share one download.
 */
export function ensureGuideImage(id: GuideImageId): Promise<string> {
  return cache.ensure(`${id}.webp`);
}

/** Fetches every illustration in the background when the guide opens, so later steps (and offline use) are ready. */
export function prefetchGuideImages(): void {
  for (const id of GUIDE_IMAGE_IDS) {
    ensureGuideImage(id).catch(() => undefined);
  }
}
