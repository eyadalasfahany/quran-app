import { Skia } from '@shopify/react-native-skia';
import { act, renderHook } from '@testing-library/react-native';
import { Image } from 'react-native';

import { loadQuranFontProvider, useQuranFontProvider } from './quran-font-provider';

type ProviderModule = typeof import('./quran-font-provider');
type Loaded = { module: ProviderModule; skia: typeof Skia; image: typeof Image; calls: { op: string; family?: string }[] };

// A fresh module with its own Skia and Image objects, so the provider cache starts empty and the spies apply to it.
function loadFresh(): Loaded {
  jest.resetModules();
  let loaded: Loaded | undefined;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const module = require('./quran-font-provider') as ProviderModule;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const skia = (require('@shopify/react-native-skia') as typeof import('@shopify/react-native-skia')).Skia;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const image = (require('react-native') as typeof import('react-native')).Image;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const calls = (require('../../../../jest/skia-mock') as typeof import('../../../../jest/skia-mock')).skiaCalls;
    loaded = { calls, image, module, skia };
  });
  if (loaded === undefined) {
    throw new Error('quran-font-provider did not load');
  }
  return loaded;
}

function spyOnFont(loaded: Loaded) {
  jest.spyOn(loaded.image, 'resolveAssetSource').mockReturnValue({ height: 1, scale: 1, uri: 'file:///amiri-quran.ttf', width: 1 });
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('loadQuranFontProvider', () => {
  it('loads the font once, and two calls share one promise', async () => {
    const loaded = loadFresh();
    spyOnFont(loaded);
    const fromURI = jest.spyOn(loaded.skia.Data, 'fromURI').mockResolvedValue({} as never);

    const first = loaded.module.loadQuranFontProvider();
    const second = loaded.module.loadQuranFontProvider();

    expect(second).toBe(first);
    expect(await first).not.toBeNull();
    expect(fromURI).toHaveBeenCalledTimes(1);
    expect(loaded.calls).toContainEqual({ family: 'KFGQPCHafs', op: 'registerFont' });
  });

  it('resolves to null when the font cannot be read', async () => {
    const loaded = loadFresh();
    spyOnFont(loaded);
    // The Skia mock rejects by default: Jest has no font file to read.
    await expect(loaded.module.loadQuranFontProvider()).resolves.toBeNull();
  });

  it('stays null after a failed load, without a second attempt', async () => {
    const loaded = loadFresh();
    spyOnFont(loaded);
    const fromURI = jest.spyOn(loaded.skia.Data, 'fromURI').mockRejectedValue(new Error('missing'));

    await expect(loaded.module.loadQuranFontProvider()).resolves.toBeNull();
    await expect(loaded.module.loadQuranFontProvider()).resolves.toBeNull();
    expect(fromURI).toHaveBeenCalledTimes(1);
  });
});

describe('useQuranFontProvider', () => {
  it('returns the provider once the font has loaded', async () => {
    jest.spyOn(Image, 'resolveAssetSource').mockReturnValue({ height: 1, scale: 1, uri: 'file:///amiri-quran.ttf', width: 1 });
    jest.spyOn(Skia.Data, 'fromURI').mockResolvedValue({} as never);
    const { result } = await renderHook(() => useQuranFontProvider());

    await act(async () => {
      await loadQuranFontProvider();
    });
    expect(result.current).not.toBeNull();
  });
});
