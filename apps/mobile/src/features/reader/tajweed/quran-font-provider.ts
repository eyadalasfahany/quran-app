import { Skia, type SkTypefaceFontProvider } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { Image } from 'react-native';

import { quranFontFamily, readingFonts } from '@/core/theme';

// The Quran font (the King Fahd Complex's Hafs font, ADR 0142), loaded once per process into a Skia font provider under
// the family name the Quran text uses. Coloured ayahs are drawn with it (SkiaQuranText). A failed load resolves to null,
// and the caller keeps the plain path.

let loading: Promise<SkTypefaceFontProvider | null> | null = null;
let loaded: SkTypefaceFontProvider | null = null;

async function loadProvider(): Promise<SkTypefaceFontProvider | null> {
  try {
    // Skia reads the bundled font through its asset URI, as its own useFont does (Image.resolveAssetSource).
    const source = Image.resolveAssetSource(readingFonts.KFGQPCHafs);
    if (source === undefined) {
      return null;
    }
    const data = await Skia.Data.fromURI(source.uri);
    const typeface = Skia.Typeface.MakeFreeTypeFaceFromData(data);
    if (typeface === null) {
      return null;
    }
    const provider = Skia.TypefaceFontProvider.Make();
    provider.registerFont(typeface, quranFontFamily);
    loaded = provider;
    return provider;
  } catch {
    return null;
  }
}

/** The Quran font provider. Every call shares one load; the promise resolves to null when the load fails. */
export function loadQuranFontProvider(): Promise<SkTypefaceFontProvider | null> {
  if (loading === null) {
    loading = loadProvider();
  }
  return loading;
}

/** The provider once loaded, or null until then (and for good after a failed load). */
export function useQuranFontProvider(): SkTypefaceFontProvider | null {
  const [provider, setProvider] = useState<SkTypefaceFontProvider | null>(loaded);

  useEffect(() => {
    if (provider !== null) {
      return;
    }
    let active = true;
    void loadQuranFontProvider().then((next) => {
      if (active && next !== null) {
        setProvider(next);
      }
    });
    return () => {
      active = false;
    };
  }, [provider]);

  return provider;
}
