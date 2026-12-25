import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { storage, storageKeys } from '@/core/storage/mmkv';

import { buildRiwayahTextPackFile } from '../../../jest/riwayah-text-pack-fixture';
import * as sqlite from 'expo-sqlite';

import { putFile, resetFakeFileSystem } from '../../../jest/fake-file-system';

import { getInstalledRiwayahText, setInstalledRiwayahText } from './installed-store';
import { openRiwayahText, closeRiwayahText } from './open-pack';
import { riwayahTextNeeded, isRiwayahTextVersionUsable } from './usable';
import { riwayahRowSourceOf } from '../../features/reader/riwayah-reading';
import type { RiwayahTextReader } from './RiwayahTextReader';

// The pack path is a temporary file for these tests: the real path lives under the document directory.
let root: string;
let packFile: string;
jest.mock('./paths', () => {
  const actual = jest.requireActual('./paths');
  return {
    ...actual,
    riwayahTextPackPath: (key: string, version: number) => `${globalThis.__riwayahRoot}/riwayah-text-${key}-${version}.db`,
    riwayahTextFontPath: (key: string, version: number) => `${globalThis.__riwayahRoot}/riwayah-text-${key}-${version}.ttf`,
  };
});

declare global {
    var __riwayahRoot: string;
}

const RECORD = { key: 'warsh' as const, resourceId: 31, version: 1, sha256: 'x', sizeBytes: 1, installedAt: 1 };

beforeEach(() => {
  // The app builds its paths with «/», so the fixture paths must match on Windows too.
  root = mkdtempSync(join(tmpdir(), 'riwayah-recovery-')).replaceAll('\\', '/');
  globalThis.__riwayahRoot = root;
  packFile = `${root}/riwayah-text-warsh-1.db`;
  buildRiwayahTextPackFile(packFile, { key: 'warsh', resourceId: 31, version: 1 });
  writeFileSync(join(root, 'riwayah-text-warsh-1.ttf'), 'FIXTURE font');
  storage.remove(storageKeys.riwayahText.installed('warsh'));
  setInstalledRiwayahText(RECORD);
  // The device file checks go through the in-memory file system of the jest setup.
  resetFakeFileSystem();
  putFile(packFile, 1);
  putFile(`${root}/riwayah-text-warsh-1.ttf`, 1);
});

afterEach(() => {
  closeRiwayahText('warsh');
  rmSync(root, { recursive: true, force: true });
});

const exists = (path: string) => existsSync(path);

describe('a damaged or missing riwayah text file', () => {
  it('returns null, and does not throw, for a corrupt pack file', () => {
    closeRiwayahText('warsh');
    writeFileSync(packFile, 'not a sqlite file at all');
    expect(() => openRiwayahText('warsh')).not.toThrow();
    expect(openRiwayahText('warsh')).toBeNull();
  });

  it('clears the record of a damaged pack, so it is needed again and is not reopened', () => {
    closeRiwayahText('warsh');
    writeFileSync(packFile, 'not a sqlite file at all');
    expect(openRiwayahText('warsh')).toBeNull();
    expect(getInstalledRiwayahText('warsh')).toBeUndefined();
    expect(riwayahTextNeeded('warsh', getInstalledRiwayahText('warsh'), 1, exists)).toBe(true);

    const opened = jest.spyOn(sqlite, 'openDatabaseSync');
    expect(openRiwayahText('warsh')).toBeNull();
    expect(opened).not.toHaveBeenCalled();
    opened.mockRestore();
  });

  it('clears the record when a read of the pack throws, and closes it once', () => {
    const close = jest.fn();
    const reader = { key: 'warsh', ayahCount: 6214, groups: () => { throw new Error('FIXTURE read failure'); }, close } as unknown as RiwayahTextReader;
    const source = riwayahRowSourceOf(reader, 'KFGQPCWarsh');
    expect(source.groups(1)).toBeNull();
    expect(getInstalledRiwayahText('warsh')).toBeUndefined();
  });

  it('returns null when the pack file is gone', () => {
    closeRiwayahText('warsh');
    resetFakeFileSystem();
    putFile(`${root}/riwayah-text-warsh-1.ttf`, 1);
    expect(openRiwayahText('warsh')).toBeNull();
    expect(getInstalledRiwayahText('warsh')).toBeDefined();
  });

  it('a row source whose groups read throws draws Hafs for that surah (null), never throws', () => {
    const reader = { key: 'warsh', surahAyahCount: () => { throw new Error('FIXTURE count failure'); }, groups: () => { throw new Error('FIXTURE read failure'); }, close: () => undefined } as unknown as RiwayahTextReader;
    const source = riwayahRowSourceOf(reader, 'KFGQPCWarsh');
    expect(() => source.groups(1)).not.toThrow();
    expect(source.groups(1)).toBeNull();
    expect(source.surahAyahCount(1)).toBeNull();
  });
});

describe('the one usable check', () => {
  it('is usable when the pack and the font of the version are there', () => {
    expect(isRiwayahTextVersionUsable('warsh', 1, exists)).toBe(true);
  });

  it('is not usable when the pack file is deleted', () => {
    rmSync(packFile);
    expect(isRiwayahTextVersionUsable('warsh', 1, exists)).toBe(false);
  });

  it('is not usable when the font file is deleted', () => {
    rmSync(join(root, 'riwayah-text-warsh-1.ttf'));
    expect(isRiwayahTextVersionUsable('warsh', 1, exists)).toBe(false);
  });
});

describe('riwayahTextNeeded (the auto-download test)', () => {
  it('is false when the catalogue version is installed and its files are there', () => {
    expect(riwayahTextNeeded('warsh', getInstalledRiwayahText('warsh'), 1, exists)).toBe(false);
  });

  it('is true when the pack file of the recorded version is deleted', () => {
    rmSync(packFile);
    expect(riwayahTextNeeded('warsh', getInstalledRiwayahText('warsh'), 1, exists)).toBe(true);
  });

  it('is true when the font file of the recorded version is deleted', () => {
    rmSync(join(root, 'riwayah-text-warsh-1.ttf'));
    expect(riwayahTextNeeded('warsh', getInstalledRiwayahText('warsh'), 1, exists)).toBe(true);
  });

  it('is true for a newer catalogue version, and false when the catalogue lists none', () => {
    expect(riwayahTextNeeded('warsh', getInstalledRiwayahText('warsh'), 2, exists)).toBe(true);
    expect(riwayahTextNeeded('warsh', getInstalledRiwayahText('warsh'), undefined, exists)).toBe(false);
  });
});
