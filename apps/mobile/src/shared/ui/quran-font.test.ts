import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { quranGlyphs } from './quran-glyphs';

// The Hafs font (ADR 0142): bundled unmodified, so its file hash is fixed, and every codepoint the drawn verses use
// must have a glyph in it.
const fontPath = join(process.cwd(), 'assets/fonts/KFGQPC/uthmanic_hafs_v20.ttf');
const seedPath = join(process.cwd(), 'assets/db/tanzil-seed.db');
const FONT_SHA256 = 'd560bbbc7a90a4f4d416d206a5ac48bd8a1ad00273d64d232f16ca54941bd041';
// A zero-width non-joiner is a control that the shaper handles, not a glyph of its own.
const ZWNJ = 0x200c;

type Cmap = (codepoint: number) => number;

function u16(data: Buffer, at: number): number {
  return data.readUInt16BE(at);
}

function u32(data: Buffer, at: number): number {
  return data.readUInt32BE(at);
}

// Reads the font's cmap table: the Unicode subtable (format 4 or 12). Returns the glyph id of a codepoint, 0 when absent.
function readCmap(data: Buffer): Cmap {
  const tables = u16(data, 4);
  let cmapOffset = -1;
  for (let index = 0; index < tables; index += 1) {
    const record = 12 + index * 16;
    if (data.toString('ascii', record, record + 4) === 'cmap') {
      cmapOffset = u32(data, record + 8);
    }
  }
  if (cmapOffset < 0) {
    throw new Error('the font has no cmap table');
  }
  const subtableCount = u16(data, cmapOffset + 2);
  const candidates: { format: number; offset: number; platform: number; encoding: number }[] = [];
  for (let index = 0; index < subtableCount; index += 1) {
    const record = cmapOffset + 4 + index * 8;
    const platform = u16(data, record);
    const encoding = u16(data, record + 2);
    const offset = cmapOffset + u32(data, record + 4);
    candidates.push({ encoding, format: u16(data, offset), offset, platform });
  }
  const unicode = candidates.find((c) => (c.platform === 3 && c.encoding === 10) || c.format === 12) ??
    candidates.find((c) => c.platform === 3 && c.encoding === 1) ??
    candidates.find((c) => c.platform === 0);
  if (unicode === undefined) {
    throw new Error('the font has no Unicode cmap subtable');
  }
  const sub = unicode.offset;
  if (unicode.format === 12) {
    const groups = u32(data, sub + 12);
    return (codepoint) => {
      for (let index = 0; index < groups; index += 1) {
        const group = sub + 16 + index * 12;
        const start = u32(data, group);
        const end = u32(data, group + 4);
        if (codepoint >= start && codepoint <= end) {
          return u32(data, group + 8) + (codepoint - start);
        }
      }
      return 0;
    };
  }
  if (unicode.format !== 4) {
    throw new Error(`unsupported cmap format ${unicode.format}`);
  }
  const segments = u16(data, sub + 6) / 2;
  const endCodes = sub + 14;
  const startCodes = endCodes + segments * 2 + 2;
  const idDeltas = startCodes + segments * 2;
  const idRangeOffsets = idDeltas + segments * 2;
  return (codepoint) => {
    if (codepoint > 0xffff) {
      return 0;
    }
    for (let segment = 0; segment < segments; segment += 1) {
      const end = u16(data, endCodes + segment * 2);
      if (codepoint > end) {
        continue;
      }
      const start = u16(data, startCodes + segment * 2);
      if (codepoint < start) {
        return 0;
      }
      const delta = u16(data, idDeltas + segment * 2);
      const rangeOffset = u16(data, idRangeOffsets + segment * 2);
      if (rangeOffset === 0) {
        return (codepoint + delta) & 0xffff;
      }
      const at = idRangeOffsets + segment * 2 + rangeOffset + (codepoint - start) * 2;
      const glyph = u16(data, at);
      return glyph === 0 ? 0 : (glyph + delta) & 0xffff;
    }
    return 0;
  };
}

describe('the Hafs font file', () => {
  const data = readFileSync(fontPath);

  it('is the unmodified file: its sha256 is the one ADR 0142 and the font README record', () => {
    expect(createHash('sha256').update(data).digest('hex')).toBe(FONT_SHA256);
  });

  it('has a Unicode cmap that finds the space and the Arabic letters', () => {
    const glyph = readCmap(data);

    expect(glyph(0x20)).toBeGreaterThan(0);
    expect(glyph(0x0628)).toBeGreaterThan(0);
    expect(glyph(0xfffe)).toBe(0);
  });

  it('has a glyph for every codepoint the drawn verses use, except the non-joiner', () => {
    const glyph = readCmap(data);
    const db = new DatabaseSync(seedPath, { readOnly: true });
    try {
      const verses = db.prepare('SELECT text_uthmani FROM verses').all() as { text_uthmani: string }[];
      const missing = new Set<number>();
      for (const { text_uthmani: stored } of verses) {
        for (const char of quranGlyphs(stored)) {
          const codepoint = char.codePointAt(0) ?? 0;
          if (codepoint !== ZWNJ && glyph(codepoint) === 0) {
            missing.add(codepoint);
          }
        }
      }
      expect([...missing].map((codepoint) => codepoint.toString(16))).toEqual([]);
    } finally {
      db.close();
    }
  });
});
