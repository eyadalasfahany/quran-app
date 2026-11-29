import { Directory, File, Paths } from 'expo-file-system';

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

/** Where an illustration is served. `EXPO_PUBLIC_PRAYER_GUIDE_IMAGES_URL` points a dev build at a local copy. */
export function guideImageUrl(id: GuideImageId): string {
  const base = (process.env.EXPO_PUBLIC_PRAYER_GUIDE_IMAGES_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
  return `${base}/${id}.webp`;
}

function imageDirectory(): Directory {
  return new Directory(Paths.document, 'prayer-guide', 'v1');
}

function imageFile(id: GuideImageId): File {
  return new File(imageDirectory(), `${id}.webp`);
}

/** The illustration's local file URI when it has been downloaded, else null. */
export function cachedGuideImage(id: GuideImageId): string | null {
  const file = imageFile(id);
  return file.exists && file.size > 0 ? file.uri : null;
}

const inFlight = new Map<GuideImageId, Promise<string>>();

/**
 * The illustration's local URI, downloading it first when needed. The download lands in a `.part` file and is moved
 * into place only when complete, so a dropped connection never leaves a half image. Concurrent calls share one download.
 */
export function ensureGuideImage(id: GuideImageId): Promise<string> {
  const cached = cachedGuideImage(id);
  if (cached !== null) {
    return Promise.resolve(cached);
  }
  const running = inFlight.get(id);
  if (running !== undefined) {
    return running;
  }
  const download = (async () => {
    const directory = imageDirectory();
    if (!directory.exists) {
      directory.create({ intermediates: true, idempotent: true });
    }
    const part = new File(directory, `${id}.webp.part`);
    if (part.exists) {
      part.delete();
    }
    try {
      await File.downloadFileAsync(guideImageUrl(id), part, { idempotent: true });
      if (part.size === 0) {
        throw new Error(`Prayer-guide image ${id} arrived empty.`);
      }
      part.move(imageFile(id));
      return imageFile(id).uri;
    } catch (error) {
      if (part.exists) {
        part.delete();
      }
      throw error;
    }
  })().finally(() => inFlight.delete(id));
  inFlight.set(id, download);
  return download;
}

/** Fetches every illustration in the background when the guide opens, so later steps (and offline use) are ready. */
export function prefetchGuideImages(): void {
  for (const id of GUIDE_IMAGE_IDS) {
    ensureGuideImage(id).catch(() => undefined);
  }
}
