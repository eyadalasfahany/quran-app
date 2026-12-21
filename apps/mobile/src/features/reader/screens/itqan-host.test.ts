import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// Jest runs from apps/mobile. The Itqan host is opened only as a link from the Sources row.
const ROOTS = ['src', 'app'];
const HOST = 'cms.itqan.dev';
// The Sources row and its test name the host; the locale files hold the credit copy.
const ALLOWED = new Set([
  join('src', 'features', 'reader', 'screens', 'SourcesScreen.tsx'),
  join('src', 'features', 'reader', 'screens', 'SourcesScreen.test.tsx'),
  join('src', 'features', 'reader', 'screens', 'itqan-host.test.ts'),
  join('src', 'core', 'i18n', 'locales', 'ar.json'),
  join('src', 'core', 'i18n', 'locales', 'en.json'),
]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : [path];
  });
}

describe('the Itqan host', () => {
  it('appears only in the Sources row, its test and the locale files', () => {
    const mentions = ROOTS.flatMap(sourceFiles)
      .filter((file) => readFileSync(file, 'utf8').includes(HOST))
      .map((file) => relative('.', file))
      .filter((file) => !ALLOWED.has(file));

    expect(mentions).toEqual([]);
  });
});
