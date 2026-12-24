import { tajweedColorNames, type TajweedColorName } from '@quran/design-tokens';

import { storage, storageKeys } from '@/core/storage/mmkv';
import { READER_MODES, type ReaderMode } from './anchor/reading-anchor';
import { DEFAULT_MUSHAF, isMushafKey, type MushafKey } from './mushafs';

export const READER_SETTINGS_VERSION = 1;
export const FONT_SCALE_MIN = 0.8;
export const FONT_SCALE_MAX = 1.6;
export const FONT_SCALE_STEP = 0.1;
/** Mushaf page zoom in 25% steps, up to 300% (ADR 0090 items 9 and 15), down to 50% where the page is taller than the window (ADR 0145). */
export const MUSHAF_ZOOM_MIN = 0.5;
export const MUSHAF_ZOOM_DEFAULT = 1;
export const MUSHAF_ZOOM_MAX = 3;
export const MUSHAF_ZOOM_STEP = 0.25;

export type MushafPageTurn = 'vertical' | 'horizontal';

export type ReaderSettings = {
  mode: ReaderMode;
  fontScale: number;
  /** Page zoom in Mushaf mode; one global value for every riwayah (clamped to [0.5, 3], snapped to 0.25). */
  mushafZoom: number;
  /** Mushaf page navigation: vertical free scroll (default) or horizontal book-style paging (ADR 0115). */
  mushafPageTurn: MushafPageTurn;
  mushaf: MushafKey;
  tafsirId: number | null;
  /** Tajweed colours in Reading and Focus (ADR 0121). On by default. */
  tajweed: boolean;
  /** The tajweed colours switched off (ADR 0121), in `tajweedColorNames` order. Their runs read as plain text. */
  tajweedHidden: TajweedColorName[];
};

export type ReaderChoice = {
  tafsirChosen: boolean;
  tafsirId: number | null;
};

export type LoadedReaderSettings = ReaderSettings & ReaderChoice;

export type ReaderResourceOverride = {
  tafsirChosen: boolean;
  tafsirId: number | null;
};

// `translationIds` was removed by ADR 0014. Blobs written before that still carry it; it is ignored on read
// and dropped on the next write.
type PersistedReaderSettings = {
  version?: unknown;
  mode?: unknown;
  fontScale?: unknown;
  mushafZoom?: unknown;
  mushafPageTurn?: unknown;
  mushaf?: unknown;
  tajweed?: unknown;
  tajweedHidden?: unknown;
  tafsirChosen?: unknown;
  tafsirId?: unknown;
};

export function defaultReaderSettings(): LoadedReaderSettings {
  return {
    // New readers start in the Mushaf (ADR 0120).
    mode: 'mushaf',
    fontScale: 1,
    mushafZoom: MUSHAF_ZOOM_DEFAULT,
    mushafPageTurn: 'vertical',
    mushaf: DEFAULT_MUSHAF,
    tafsirId: null,
    tafsirChosen: false,
    tajweed: true,
    tajweedHidden: [],
  };
}

export function clampFontScale(value: unknown): number {
  const numeric = typeof value === 'number' && Number.isFinite(value) ? value : 1;
  const clamped = Math.min(FONT_SCALE_MAX, Math.max(FONT_SCALE_MIN, numeric));
  const steps = Math.round((clamped - FONT_SCALE_MIN) / FONT_SCALE_STEP);
  const snapped = FONT_SCALE_MIN + steps * FONT_SCALE_STEP;
  return Math.round(snapped * 10) / 10;
}

/** A stored zoom, snapped to 25% steps in [0.5, 3]. A missing or non-numeric value reads as 1. */
export function clampMushafZoom(value: unknown): number {
  const numeric = typeof value === 'number' && Number.isFinite(value) ? value : MUSHAF_ZOOM_DEFAULT;
  const clamped = Math.min(MUSHAF_ZOOM_MAX, Math.max(MUSHAF_ZOOM_MIN, numeric));
  const steps = Math.round((clamped - MUSHAF_ZOOM_MIN) / MUSHAF_ZOOM_STEP);
  return Math.round((MUSHAF_ZOOM_MIN + steps * MUSHAF_ZOOM_STEP) * 100) / 100;
}

export function migrateReaderSettings(raw: unknown): LoadedReaderSettings {
  const defaults = defaultReaderSettings();
  if (raw === null || typeof raw !== 'object') {
    return defaults;
  }

  const blob = raw as PersistedReaderSettings;
  const tafsirChosen = blob.tafsirChosen === true;
  const tafsirId = tafsirChosen ? integerOrNull(blob.tafsirId) : null;

  return {
    mode: isReaderMode(blob.mode) ? blob.mode : defaults.mode,
    fontScale: clampFontScale(blob.fontScale),
    mushafZoom: clampMushafZoom(blob.mushafZoom),
    mushafPageTurn: isMushafPageTurn(blob.mushafPageTurn) ? blob.mushafPageTurn : defaults.mushafPageTurn,
    // A blob without a mushaf (or with a legacy quranFont, ADR 0090) reads the default; the old key is never written back.
    mushaf: isMushafKey(blob.mushaf) ? blob.mushaf : defaults.mushaf,
    // Only an explicit false turns the colours off; a blob without the key reads as on.
    tajweed: blob.tajweed !== false,
    tajweedHidden: hiddenTajweedColours(blob.tajweedHidden),
    tafsirChosen,
    tafsirId,
  };
}

export function readReaderSettings(): LoadedReaderSettings {
  const raw = storage.getString(storageKeys.readerSettings);
  if (raw === undefined) {
    return defaultReaderSettings();
  }
  try {
    return migrateReaderSettings(JSON.parse(raw) as unknown);
  } catch {
    return defaultReaderSettings();
  }
}

export function readReaderResourceOverride(): ReaderResourceOverride {
  const loaded = readReaderSettings();
  return {
    tafsirChosen: loaded.tafsirChosen,
    tafsirId: loaded.tafsirId,
  };
}

export function writeReaderSettings(settings: LoadedReaderSettings): void {
  const blob: PersistedReaderSettings = {
    version: READER_SETTINGS_VERSION,
    mode: settings.mode,
    fontScale: clampFontScale(settings.fontScale),
    mushafZoom: clampMushafZoom(settings.mushafZoom),
    mushafPageTurn: settings.mushafPageTurn,
    mushaf: settings.mushaf,
    tajweed: settings.tajweed,
    tajweedHidden: hiddenTajweedColours(settings.tajweedHidden),
    tafsirChosen: settings.tafsirChosen,
    tafsirId: settings.tafsirId,
  };
  storage.set(storageKeys.readerSettings, JSON.stringify(blob));
}

export function resourceChoiceChanged(previous: ReaderChoice, next: ReaderChoice): boolean {
  return previous.tafsirChosen !== next.tafsirChosen || previous.tafsirId !== next.tafsirId;
}

/** Keeps the stored names that are tajweed colours, once each, in `tajweedColorNames` order. Anything else reads as none. */
export function hiddenTajweedColours(value: unknown): TajweedColorName[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const stored = new Set<unknown>(value);
  return tajweedColorNames.filter((name) => stored.has(name));
}

function integerOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) ? value : null;
}

function isReaderMode(value: unknown): value is ReaderMode {
  return typeof value === 'string' && (READER_MODES as readonly string[]).includes(value);
}

function isMushafPageTurn(value: unknown): value is MushafPageTurn {
  return value === 'vertical' || value === 'horizontal';
}
