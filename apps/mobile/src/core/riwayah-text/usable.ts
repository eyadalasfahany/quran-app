import type { InstalledRiwayahText, RiwayahTextKey } from './types';
import { riwayahTextFontPath, riwayahTextPackPath } from './paths';

export type FileExists = (path: string) => boolean;

/**
 * The one check that says an installed version can be used: its pack file and its font file of the recorded version are
 * both on the device. The installer, the hook and the auto-download's «needed» test all ask this.
 */
export function isRiwayahTextVersionUsable(key: RiwayahTextKey, version: number, exists: FileExists): boolean {
  return exists(riwayahTextPackPath(key, version)) && exists(riwayahTextFontPath(key, version));
}

/**
 * Whether the auto-download must fetch the text: the catalogue lists a version and the installed record is missing, is
 * another version, or its files are gone (the pack or the font). Pure: the caller reads the record, the catalogue version
 * and the file check.
 */
export function riwayahTextNeeded(
  key: RiwayahTextKey,
  installed: Pick<InstalledRiwayahText, 'version'> | undefined,
  catalogVersion: number | undefined,
  exists: FileExists,
): boolean {
  if (catalogVersion === undefined) {
    return false;
  }
  if (installed === undefined || installed.version !== catalogVersion) {
    return true;
  }
  return !isRiwayahTextVersionUsable(key, installed.version, exists);
}
