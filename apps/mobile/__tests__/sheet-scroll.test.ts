import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const ROOT = join(__dirname, '..', 'src', 'features');

const NOT_IN_A_SHEET = [
  // The shared scroll view itself falls back to a plain one outside a sheet.
  'reader/components/SheetScrollView.tsx',
  // On a wide window the tab intro is a centred card, which has no heights to drag between.
  'onboarding/components/TabIntroSheet.tsx',
];

describe('sheets (ADR 0139)', () => {
  it('scroll only through SheetScrollView, so at half a swipe lifts the sheet instead of scrolling inside it', () => {
    const offenders = (readdirSync(ROOT, { recursive: true }) as string[])
      .map((file) => file.replaceAll('\\', '/'))
      .filter((file) => /Sheet[A-Za-z]*\.tsx$/.test(file) && !NOT_IN_A_SHEET.includes(file))
      .filter((file) => {
        const source = readFileSync(join(ROOT, file), 'utf8');
        // A sideways strip doesn't compete with the sheet's drag.
        const opened = source.match(/<(ScrollView|FlatList|FlashList|SectionList)\b[^>]*/g) ?? [];
        return opened.some((tag) => !/\bhorizontal\b/.test(tag));
      });
    expect(offenders).toEqual([]);
  });
});
