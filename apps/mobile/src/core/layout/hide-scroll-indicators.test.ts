import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { FlatList, SectionList } from 'react-native';

import { HIDDEN_SCROLL_INDICATORS, type WithDefaultProps } from './hide-scroll-indicators';

const defaultsOf = (component: unknown) => (component as WithDefaultProps).defaultProps;

/** The opening tag that starts at `start`, up to its closing `>` outside any braces. */
function openingTag(source: string, start: number): string {
  let depth = 0;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    if (char === '{') {
      depth += 1;
    } else if (char === '}') {
      depth -= 1;
    } else if (char === '>' && depth === 0) {
      return source.slice(start, index);
    }
  }
  return source.slice(start);
}

function componentFiles(root: string): string[] {
  return readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.tsx') && !file.endsWith('.test.tsx'))
    .map((file) => join(root, file));
}

describe('hide-scroll-indicators', () => {
  it('hides both indicators on the class-based lists', () => {
    expect(defaultsOf(FlatList)).toMatchObject(HIDDEN_SCROLL_INDICATORS);
    expect(defaultsOf(SectionList)).toMatchObject(HIDDEN_SCROLL_INDICATORS);
  });

  it('finds an explicit indicator choice on every ScrollView and FlashList, which ignore defaults', () => {
    const mobile = join(__dirname, '../../..');
    const missing = [...componentFiles(join(mobile, 'src')), ...componentFiles(join(mobile, 'app'))].flatMap((file) => {
      const source = readFileSync(file, 'utf8');
      return [...source.matchAll(/<(?:Animated\.)?(?:ScrollView|FlashList)(?=[\s>])/g)]
        .filter((match) => !/ScrollIndicator|HIDDEN_SCROLL_INDICATORS/.test(openingTag(source, match.index)))
        .map(() => file);
    });
    expect(missing).toEqual([]);
  });

  // On an iPad the back button lies in the strip where iOS reads a tap as «scroll to top», so back lost the reader's place.
  it('switches off the scroll to the top on every vertical ScrollView and FlashList', () => {
    expect(HIDDEN_SCROLL_INDICATORS.scrollsToTop).toBe(false);
    const mobile = join(__dirname, '../../..');
    const missing = [...componentFiles(join(mobile, 'src')), ...componentFiles(join(mobile, 'app'))].flatMap((file) => {
      const source = readFileSync(file, 'utf8');
      return [...source.matchAll(/<(?:Animated\.)?(?:ScrollView|FlashList)(?=[\s>])/g)]
        .map((match) => openingTag(source, match.index))
        .filter((tag) => !/\shorizontal\b/.test(tag) && !/HIDDEN_SCROLL_INDICATORS|scrollsToTop=\{false\}|MushafScrollView/.test(tag))
        .map(() => file);
    });
    expect(missing).toEqual([]);
  });
});