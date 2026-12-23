import { act, renderHook } from '@testing-library/react-native';
import { File } from 'expo-file-system';

import { storage, storageKeys } from '@/core/storage/mmkv';
import { bumpCatalogVersion } from '@/core/sync/catalog-version';

import { installSvgMushafTajweed } from './install-svg-mushaf-tajweed';
import { setInstalledSvgMushafTajweed } from './installed-store';
import { openSvgMushafTajweedPack } from './open-pack';
import { useSvgMushafPackStore } from './svg-mushaf-pack-store';
import {
  isSvgMushafTajweedDownloadRunning,
  isSvgMushafTajweedNeeded,
  readInstalledSvgMushafTajweed,
  startSvgMushafTajweedDownload,
  useSvgMushafTajweedPack,
} from './useSvgMushafTajweedPack';
import type { SvgMushafTajweedReader } from './SvgMushafTajweedReader';
import type { SvgMushafInstallResult } from './types';

// The installer, the catalogue read and the reader are mocked; the record and the file are real (the fake file system).
let mockCatalogRow: { version: number } | undefined;

jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => ({ executor: { get: () => mockCatalogRow } }),
}));

jest.mock('./install-svg-mushaf-tajweed', () => ({ installSvgMushafTajweed: jest.fn() }));
jest.mock('./open-pack', () => ({ openSvgMushafTajweedPack: jest.fn(() => null), closeSvgMushafTajweedPack: jest.fn() }));

const mockInstall = jest.mocked(installSvgMushafTajweed);
const mockOpen = jest.mocked(openSvgMushafTajweedPack);

const packPath = (version: number): string => `file:///documents/packs/svg-mushaf-tajweed-hafs-${version}.db`;

function installedFile(version: number): void {
  (new File(packPath(version)) as unknown as { writeSync(text: string): void }).writeSync('x');
}

function record(version: number) {
  return { key: 'hafs' as const, resourceId: 21, version, sha256: 'abc', sizeBytes: 1, installedAt: 1 };
}

beforeEach(() => {
  useSvgMushafPackStore.setState({ byKey: {}, revision: 0 });
  mockCatalogRow = { version: 2 };
  storage.remove(storageKeys.svgMushaf.tajweedInstalled('hafs'));
  for (const version of [1, 2]) {
    const file = new File(packPath(version));
    if (file.exists) {
      file.delete();
    }
  }
  mockInstall.mockReset();
  mockOpen.mockReset();
  mockOpen.mockReturnValue(null);
  bumpCatalogVersion();
});

describe('useSvgMushafTajweedPack', () => {
  it('returns null when no tajweed pack is recorded', async () => {
    const { result } = await renderHook(() => useSvgMushafTajweedPack('hafs'));

    expect(result.current).toBeNull();
    expect(mockOpen).not.toHaveBeenCalled();
  });

  it('returns the opened reader of the recorded version when its file is there', async () => {
    const reader = { close: jest.fn() } as unknown as SvgMushafTajweedReader;
    mockOpen.mockReturnValue(reader);
    setInstalledSvgMushafTajweed(record(2));
    installedFile(2);

    const { result } = await renderHook(() => useSvgMushafTajweedPack('hafs'));

    expect(result.current).toBe(reader);
    expect(mockOpen).toHaveBeenCalledWith('hafs');
  });

  it('clears a record whose file is gone and reads as absent', () => {
    setInstalledSvgMushafTajweed(record(2));

    expect(readInstalledSvgMushafTajweed('hafs')).toBeUndefined();
    expect(storage.getString(storageKeys.svgMushaf.tajweedInstalled('hafs'))).toBeUndefined();
  });

  it('re-renders when an install finishes', async () => {
    const { result } = await renderHook(() => useSvgMushafTajweedPack('hafs'));
    expect(result.current).toBeNull();

    const reader = { close: jest.fn() } as unknown as SvgMushafTajweedReader;
    mockOpen.mockReturnValue(reader);
    setInstalledSvgMushafTajweed(record(2));
    installedFile(2);
    await act(async () => {
      useSvgMushafPackStore.getState().bumpRevision();
    });

    expect(result.current).toBe(reader);
  });
});

describe('isSvgMushafTajweedNeeded', () => {
  it('is false when the catalogue lists no tajweed pack for the riwayah', () => {
    mockCatalogRow = undefined;

    expect(isSvgMushafTajweedNeeded('hafs')).toBe(false);
  });

  it('is true when the catalogue lists one and nothing is installed', () => {
    expect(isSvgMushafTajweedNeeded('hafs')).toBe(true);
  });

  it('is false at the installed version and true for a newer catalogue version', () => {
    setInstalledSvgMushafTajweed(record(2));
    installedFile(2);
    expect(isSvgMushafTajweedNeeded('hafs')).toBe(false);

    mockCatalogRow = { version: 3 };
    expect(isSvgMushafTajweedNeeded('hafs')).toBe(true);
  });
});

describe('startSvgMushafTajweedDownload', () => {
  it('runs one install per riwayah, re-renders the readers on success and clears the running flag', async () => {
    let finish: (result: SvgMushafInstallResult) => void = () => undefined;
    mockInstall.mockReturnValue(new Promise<SvgMushafInstallResult>((done) => (finish = done)));
    const revision = useSvgMushafPackStore.getState().revision;

    const first = startSvgMushafTajweedDownload('hafs');
    const second = startSvgMushafTajweedDownload('hafs');
    expect(second).toBe(first);
    expect(isSvgMushafTajweedDownloadRunning('hafs')).toBe(true);
    expect(mockInstall).toHaveBeenCalledTimes(1);

    await act(async () => {
      finish({ status: 'installed' });
      await first;
    });

    expect(useSvgMushafPackStore.getState().revision).toBe(revision + 1);
    expect(isSvgMushafTajweedDownloadRunning('hafs')).toBe(false);
  });

  it('does not re-render when the install fails', async () => {
    mockInstall.mockResolvedValue({ status: 'failed', reason: 'network' });
    const revision = useSvgMushafPackStore.getState().revision;

    await startSvgMushafTajweedDownload('hafs');

    expect(useSvgMushafPackStore.getState().revision).toBe(revision);
  });
});
