import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const SRC = join(process.cwd(), 'src');

function sources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return sources(path);
    }
    return /\.tsx?$/u.test(entry.name) && !entry.name.includes('.test.') ? [path] : [];
  });
}

// Developer, 26 Dec 2026 (ADR 0159): only Home and the menu open the whole-app search (and the Discover tour, which shows it).
// The القرآن tab keeps its own search.
describe('who opens the whole-app search', () => {
  it('is Home, the menu and the Discover tour only', () => {
    const openers = sources(SRC)
      .filter((path) => /['"`]\/search['"`?]/u.test(readFileSync(path, 'utf8')))
      .map((path) => relative(SRC, path))
      .sort();

    expect(openers).toEqual([
      'features/discover/registry.ts',
      'features/home/screens/HomeScreen.tsx',
      'features/menu/screens/MenuScreen.tsx',
    ]);
  });

  it('leaves the القرآن tab on its own search', () => {
    const users = [...sources(join(SRC, 'features/library')), ...sources(join(SRC, 'features/reader'))].filter((path) =>
      readFileSync(path, 'utf8').includes('@/features/search/'),
    );

    expect(users).toEqual([]);
  });
});
