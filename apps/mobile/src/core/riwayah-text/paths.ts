import { Paths } from 'expo-file-system';

import type { RiwayahTextKey } from './types';

// Under documents, beside the mushaf packs: the OS may clear the cache, and the text must survive it.
export function riwayahTextDirectory(): string {
  return `${Paths.document.uri.replace(/\/+$/, '')}/packs`;
}

export function riwayahTextPackPath(key: RiwayahTextKey, version: number): string {
  return `${riwayahTextDirectory()}/riwayah-text-${key}-${version}.db`;
}

export function riwayahTextPartPath(key: RiwayahTextKey, version: number): string {
  return `${riwayahTextPackPath(key, version)}.part`;
}

/** The font the pack carries, written unmodified beside the pack (ADR 0142: never subset or converted). */
export function riwayahTextFontPath(key: RiwayahTextKey, version: number): string {
  return `${riwayahTextDirectory()}/riwayah-text-${key}-${version}.ttf`;
}
