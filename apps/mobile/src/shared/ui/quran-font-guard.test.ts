import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// No screen may draw a verse in the Hafs font without the glyph map (ADR 0142). Only these files name the Quran font:
// the theme and text styles, the two drawing paths that split an ayah themselves, and the share card, which runs its
// text through the map too.
const SRC = join(process.cwd(), 'src');
const ALLOWED = new Set([
  'core/theme/fonts.ts',
  'core/theme/index.ts',
  'shared/ui/textStyles.ts',
  'features/reader/components/SkiaQuranText.tsx',
  'features/reader/tajweed/quran-font-provider.ts',
  'features/reader/share/components/AyahShareCard.tsx',
]);
const PATTERN = /quranFontFamily|'KFGQPCHafs'|"KFGQPCHafs"/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }
    return /\.(ts|tsx)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe('the Hafs font is named only where the glyph map applies', () => {
  it('is used only in the allow-list', () => {
    const outside = sourceFiles(SRC)
      .map((path) => relative(SRC, path).replaceAll('\\', '/'))
      .filter((path) => !ALLOWED.has(path))
      .filter((path) => PATTERN.test(readFileSync(join(SRC, path), 'utf8')));

    expect(outside).toEqual([]);
  });

  it('every allowed file that names the font is still on the list', () => {
    for (const path of ALLOWED) {
      expect(PATTERN.test(readFileSync(join(SRC, path), 'utf8'))).toBe(true);
    }
  });
});
