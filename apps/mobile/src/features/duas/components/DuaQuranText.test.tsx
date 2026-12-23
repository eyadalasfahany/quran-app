import { quranGlyphs } from '@/shared/ui/quran-glyphs';
import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';
import { ORNATE_CLOSE, ORNATE_OPEN } from '@/shared/ui';

import { DuaQuranText, type DuaQuranVerse } from './DuaQuranText';

// Placeholder verses, not Quran text. The trailing space and the marks check that nothing is trimmed or re-encoded.
const VERSES: DuaQuranVerse[] = [
  { id: 101, textUthmani: 'نص تجريبي ١ — ليس ذكرًا ' },
  { id: 102, textUthmani: 'نَصّ تجريبي ٢ — ليس ذكرًا' },
  { id: 103, textUthmani: 'FIXTURE VERSE 3 — not a dua' },
];

/** Every string under a rendered node, in order: what a reader would see joined. */
function textOf(node: unknown): string {
  if (typeof node === 'string') {
    return node;
  }
  if (Array.isArray(node)) {
    return node.map(textOf).join('');
  }
  if (node !== null && typeof node === 'object' && 'children' in node) {
    return textOf((node as { children: unknown }).children);
  }
  return '';
}

const joined = VERSES.map((verse) => verse.textUthmani).join(' ');
// Each verse as drawn: its slice of the glyph map of the joined text, which the verses share across their spaces (ADR 0142).
const drawnJoined = quranGlyphs(joined);
function drawnVerse(index: number): string {
  const start = VERSES.slice(0, index).reduce((offset, verse) => offset + verse.textUthmani.length + 1, 0);
  return drawnJoined.slice(start, start + (VERSES[index]?.textUthmani.length ?? 0));
}

describe('DuaQuranText', () => {
  it('renders the joined verse text in the Quran face', async () => {
    await renderUi(<DuaQuranText verses={VERSES} />);
    expect(screen.getByTestId('dua-quran-text')).toBeOnTheScreen();
  });

  it('renders byte-identical text to the verses joined by one space, inside the ornate brackets', async () => {
    const view = await renderUi(<DuaQuranText verses={VERSES} />);

    expect(textOf(view.toJSON())).toBe(quranGlyphs(`${ORNATE_OPEN}${joined}${ORNATE_CLOSE}`));
  });

  it('keeps the text byte-identical while a verse is highlighted', async () => {
    const view = await renderUi(<DuaQuranText activeVerseId={102} verses={VERSES} />);

    expect(textOf(view.toJSON())).toBe(quranGlyphs(`${ORNATE_OPEN}${joined}${ORNATE_CLOSE}`));
  });

  it('gives the verse being recited the active-ayah wash, and no other verse one', async () => {
    await renderUi(<DuaQuranText activeVerseId={102} verses={VERSES} />);

    const active = StyleSheet.flatten(screen.getByText(drawnVerse(1)).props.style);
    const other = StyleSheet.flatten(screen.getByText(drawnVerse(0)).props.style);

    expect(active?.backgroundColor).toBe(themes.light.colors.highlightActive);
    expect(other?.backgroundColor).toBeUndefined();
  });

  it('highlights nothing when no verse is being recited', async () => {
    await renderUi(<DuaQuranText verses={VERSES} />);

    for (const verse of VERSES) {
      expect(StyleSheet.flatten(screen.getByText(drawnVerse(VERSES.indexOf(verse))).props.style)?.backgroundColor).toBeUndefined();
    }
  });

  it('renders nothing when the verses are empty', async () => {
    await renderUi(<DuaQuranText verses={[]} />);
    expect(screen.queryByTestId('dua-quran-text')).toBeNull();
  });
});
