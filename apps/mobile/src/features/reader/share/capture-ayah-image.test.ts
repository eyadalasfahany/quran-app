import { ImageFormat, makeImageFromView } from '@shopify/react-native-skia';
import * as Sharing from 'expo-sharing';

import { captureAyahImage, shareAyahImage, shareFileName, type CardRef } from './capture-ayah-image';

// Skia and the file system are replaced here so the test can read what would be written and deleted. The fake file
// system keeps folders and files in one place, which the test reads through `fakeDisk`.
jest.mock('@shopify/react-native-skia', () => ({
  ImageFormat: { JPEG: 3, PNG: 4, WEBP: 6 },
  makeImageFromView: jest.fn(),
}));

jest.mock('expo-file-system', () => {
  const folders = new Set<string>();
  const written = new Map<string, Uint8Array>();
  const uriOf = (part: string | { uri: string }) => (typeof part === 'string' ? part : part.uri);

  class FakeDirectory {
    readonly uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map(uriOf).join('/');
    }
    get exists() {
      return folders.has(this.uri);
    }
    create() {
      folders.add(this.uri);
    }
    delete() {
      folders.delete(this.uri);
      for (const uri of [...written.keys()]) {
        if (uri.startsWith(`${this.uri}/`)) {
          written.delete(uri);
        }
      }
    }
  }

  class FakeFile {
    readonly uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map(uriOf).join('/');
    }
    create() {
      written.set(this.uri, new Uint8Array());
    }
    async write(bytes: Uint8Array) {
      written.set(this.uri, bytes);
    }
  }

  return {
    Directory: FakeDirectory,
    File: FakeFile,
    Paths: { cache: { uri: 'file:///cache' } },
    fakeDisk: { folders, written },
  };
});

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));

const disk = (jest.requireMock('expo-file-system') as { fakeDisk: { folders: Set<string>; written: Map<string, Uint8Array> } }).fakeDisk;
const ref = { current: null } as CardRef;
const makeImage = makeImageFromView as jest.MockedFunction<typeof makeImageFromView>;
const isAvailableAsync = Sharing.isAvailableAsync as jest.MockedFunction<typeof Sharing.isAvailableAsync>;
const shareAsync = Sharing.shareAsync as jest.MockedFunction<typeof Sharing.shareAsync>;

describe('shareFileName', () => {
  it('names a single ayah', () => {
    expect(shareFileName(3, 13, 13)).toBe('taybah-3-13.png');
  });

  it('names a range', () => {
    expect(shareFileName(3, 13, 14)).toBe('taybah-3-13-14.png');
  });
});

describe('captureAyahImage', () => {
  beforeEach(() => {
    disk.folders.clear();
    disk.written.clear();
    makeImage.mockReset();
  });

  it('writes the PNG bytes into the cache folder and returns the file URI', async () => {
    const bytes = new Uint8Array([137, 80, 78, 71]);
    const encodeToBytes = jest.fn(() => bytes);
    makeImage.mockResolvedValue({ encodeToBytes } as unknown as Awaited<ReturnType<typeof makeImageFromView>>);

    const uri = await captureAyahImage(ref, 'taybah-3-13.png');

    expect(makeImage).toHaveBeenCalledWith(ref);
    expect(encodeToBytes).toHaveBeenCalledWith(ImageFormat.PNG);
    expect(uri).toBe('file:///cache/ayah-share/taybah-3-13.png');
    expect(disk.written.get(uri)).toBe(bytes);
  });

  it('deletes an existing ayah-share folder before writing', async () => {
    disk.folders.add('file:///cache/ayah-share');
    disk.written.set('file:///cache/ayah-share/taybah-1-1.png', new Uint8Array([1]));
    makeImage.mockResolvedValue({ encodeToBytes: () => new Uint8Array([2]) } as unknown as Awaited<ReturnType<typeof makeImageFromView>>);

    const uri = await captureAyahImage(ref, 'taybah-3-13.png');

    expect(disk.written.has('file:///cache/ayah-share/taybah-1-1.png')).toBe(false);
    expect(disk.written.has(uri)).toBe(true);
    expect(disk.folders.has('file:///cache/ayah-share')).toBe(true);
  });

  it('throws when the capture returns no image', async () => {
    makeImage.mockResolvedValue(null);
    await expect(captureAyahImage(ref, 'taybah-3-13.png')).rejects.toThrow('capture failed');
  });
});

describe('shareAyahImage', () => {
  beforeEach(() => {
    isAvailableAsync.mockReset();
    shareAsync.mockReset();
  });

  it('opens the share sheet with the PNG options', async () => {
    isAvailableAsync.mockResolvedValue(true);
    shareAsync.mockResolvedValue();

    await shareAyahImage('file:///cache/ayah-share/taybah-3-13.png', 'Share ayah');

    expect(shareAsync).toHaveBeenCalledWith('file:///cache/ayah-share/taybah-3-13.png', {
      dialogTitle: 'Share ayah',
      mimeType: 'image/png',
      UTI: 'public.png',
    });
  });

  it('throws when sharing is unavailable and does not open the sheet', async () => {
    isAvailableAsync.mockResolvedValue(false);

    await expect(shareAyahImage('file:///cache/ayah-share/taybah-3-13.png', 'Share ayah')).rejects.toThrow('sharing unavailable');
    expect(shareAsync).not.toHaveBeenCalled();
  });
});

