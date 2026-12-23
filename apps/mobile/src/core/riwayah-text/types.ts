import type { ContentManifestResource } from '@quran/api-contract';
import type { SvgMushafInstallResult } from '../mushaf-pack/types';

/** The riwayat whose text is a separate pack (ADR 0100). Hafs is bundled and never listed here. */
export const RIWAYAH_TEXT_KEYS = ['shubah', 'warsh', 'qalun'] as const;

export type RiwayahTextKey = (typeof RIWAYAH_TEXT_KEYS)[number];

export function isRiwayahTextKey(value: string): value is RiwayahTextKey {
  return (RIWAYAH_TEXT_KEYS as readonly string[]).includes(value);
}

/** The manifest group of the text packs (API `ServedResourceGroup` riwayah_text). */
export const RIWAYAH_TEXT_GROUP: ContentManifestResource['group'] = 'riwayah_text';

/** The pack's own meta schema (`pack_schema_version`). A pack of any other schema is refused. */
export const RIWAYAH_TEXT_PACK_SCHEMA = '1';

/** Ayah counts of each riwayah's numbering: Shu'bah is Kufi (= Hafs); Warsh and Qalun are Last Madani (basmala unnumbered). */
export const RIWAYAH_TEXT_AYAH_COUNT: Readonly<Record<RiwayahTextKey, number>> = {
  shubah: 6236,
  warsh: 6214,
  qalun: 6214,
};

/** The font family each riwayah's text is drawn in (expo-font). */
export const RIWAYAH_TEXT_FAMILY: Readonly<Record<RiwayahTextKey, string>> = {
  shubah: 'KFGQPCShubah',
  warsh: 'KFGQPCWarsh',
  qalun: 'KFGQPCQalun',
};

/** The name a riwayah has in the app's Arabic interface. Used in the notices and captions. */
export const RIWAYAH_TEXT_NAME_AR: Readonly<Record<RiwayahTextKey, string>> = {
  shubah: 'شعبة',
  warsh: 'ورش',
  qalun: 'قالون',
};

/** The record of the installed text pack of one riwayah, kept in MMKV. */
export type InstalledRiwayahText = {
  key: RiwayahTextKey;
  resourceId: number;
  version: number;
  sha256: string;
  sizeBytes: number;
  installedAt: number;
};

export type RiwayahTextInstallResult = SvgMushafInstallResult;
