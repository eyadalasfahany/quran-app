import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// iOS reads a tap in the strip at the top edge as «scroll to top». In landscape the reader's toolbar lies in that strip, so
// a button press also ran the page back to al-Fatiha. Every scroll view on the reader's page must switch it off.
const READER = __dirname;
// Sheets switch it off through HIDDEN_SCROLL_INDICATORS (hide-scroll-indicators.test.ts).
const SHEETS = ['SheetScrollView.tsx'];

function pageFiles(): string[] {
  return [READER, join(READER, 'components')].flatMap((folder) =>
    readdirSync(folder)
      .filter((name) => name.endsWith('.tsx') && !name.endsWith('.test.tsx') && !SHEETS.includes(name))
      .map((name) => join(folder, name)),
  );
}

/** The opening tags of the scroll views a file draws, up to their first child. */
function scrollTags(source: string): string[] {
  return [...source.matchAll(/^\s*(?:return |const view = )?<(?:ScrollView|FlashList|FlatList)\b(?:[^\n]*\/>;|[\s\S]*?\n\s*\/?>\n)/gm)].map((match) => match[0]);
}

describe('the reader never scrolls to the top on a tap at the top edge', () => {
  const tags = pageFiles().flatMap((file) => scrollTags(readFileSync(file, 'utf8')).map((tag) => ({ file: file.slice(READER.length + 1).replaceAll('\\', '/'), tag })));

  it('finds the lists of Reading, Mushaf and Focus', () => {
    expect(new Set(tags.map(({ file }) => file))).toEqual(
      new Set([
        'HafsMushafList.tsx',
        'MushafList.tsx',
        'MushafSvgList.tsx',
        'ReadingList.tsx',
        'components/FocusStage.tsx',
        'components/InlineTafsirPassage.tsx',
        'components/MushafPager.tsx',
        'components/MushafScrollView.tsx',
      ]),
    );
  });

  it.each(tags)('$file switches it off', ({ tag }) => {
    expect(tag).toMatch(/scrollsToTop=\{false\}|renderScrollComponent=\{MushafScrollView\}/);
  });
});
