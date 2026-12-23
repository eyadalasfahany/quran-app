import { cloneElement, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';
import { Text } from 'react-native';

import { ornamentFontFamily } from '@/core/theme';

import { quranGlyphs } from './quran-glyphs';

// The ornate brackets (U+FD3E ﴾, U+FD3F ﴿) and the Arabic-Indic digits: the Hafs font has neither, so they take the
// ornament font (ADR 0142).
const ORNAMENT_RUN = /[\uFD3E\uFD3F\u0660-\u0669]+/g;

type Visitor = { text: (value: string) => void; opaque: () => void };

// Walks the children in order. Strings and numbers are text; arrays, Fragments and Text elements are entered; any other
// element is opaque (it draws its own text, so it breaks the string).
function visit(node: ReactNode, visitor: Visitor): void {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return;
  }
  if (typeof node === 'string' || typeof node === 'number') {
    visitor.text(String(node));
    return;
  }
  if (Array.isArray(node)) {
    for (const child of node) {
      visit(child, visitor);
    }
    return;
  }
  if (isValidElement(node) && (node.type === Fragment || node.type === Text)) {
    visit((node.props as { children?: ReactNode }).children, visitor);
    return;
  }
  visitor.opaque();
}

// The original text of every unbroken stretch, in order: one block per stretch, between opaque elements.
function blocksOf(children: ReactNode): string[] {
  const blocks = [''];
  visit(children, {
    opaque: () => blocks.push(''),
    text: (value) => {
      blocks[blocks.length - 1] += value;
    },
  });
  return blocks;
}

// A slice of drawn text: unchanged strings stay strings; a slice with ornaments or digits is cut, and each run of them
// is wrapped in the ornament font.
function decorate(slice: string): ReactNode {
  const nodes: ReactNode[] = [];
  let last = 0;
  let count = 0;
  for (const match of slice.matchAll(ORNAMENT_RUN)) {
    const at = match.index ?? 0;
    if (at > last) {
      nodes.push(slice.slice(last, at));
    }
    nodes.push(
      <Text key={`ornament-${count}`} style={{ fontFamily: ornamentFontFamily }}>
        {match[0]}
      </Text>,
    );
    count += 1;
    last = at + match[0].length;
  }
  if (count === 0) {
    return slice;
  }
  if (last < slice.length) {
    nodes.push(slice.slice(last));
  }
  return nodes;
}

/**
 * The children of a Quran text, drawn through the glyph map (ADR 0142). Each unbroken stretch of text is mapped once,
 * then handed back in place: the tree, keys and props are kept. Opaque elements (AyahEndMark, RecitedWords, ...) are
 * left as they are and break the stretch. Strings that need no change stay plain strings.
 */
export function quranGlyphChildren(children: ReactNode): ReactNode {
  const drawn = blocksOf(children).map((block) => quranGlyphs(block));
  let block = 0;
  let offset = 0;

  const take = (value: string): string => {
    const slice = (drawn[block] ?? '').slice(offset, offset + value.length);
    offset += value.length;
    return slice;
  };

  // A rebuilt element inside an array keeps its key; one without a key gets its position, so React logs no key warning.
  const rebuild = (node: ReactNode, index?: number): ReactNode => {
    if (node === null || node === undefined || typeof node === 'boolean') {
      return node;
    }
    if (typeof node === 'string' || typeof node === 'number') {
      return decorate(take(String(node)));
    }
    if (Array.isArray(node)) {
      return node.map((child: ReactNode, position: number) => rebuild(child, position));
    }
    if (isValidElement(node) && (node.type === Fragment || node.type === Text)) {
      const element = node as ReactElement<{ children?: ReactNode }>;
      const key = element.key ?? (index === undefined ? undefined : `glyph-${index}`);
      return cloneElement(element, key === undefined ? undefined : { key }, rebuild(element.props.children));
    }
    block += 1;
    offset = 0;
    return node;
  };

  return rebuild(children);
}

/** The original text of the children, joined; null when an opaque element is inside (its text is not ours to read). */
export function plainQuranText(children: ReactNode): string | null {
  let text = '';
  let opaque = false;
  visit(children, {
    opaque: () => {
      opaque = true;
    },
    text: (value) => {
      text += value;
    },
  });
  return opaque ? null : text;
}
