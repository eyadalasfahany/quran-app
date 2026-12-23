// Draws the mosque map's markers (ADR 0122) to PNG at 1x, 2x and 3x with headless Chrome.
// Run from apps/mobile: node scripts/generate-map-markers.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = new URL('../src/features/mosques/assets/', import.meta.url).pathname;

// Design tokens: brandSurface, playerAccent, playerBg, and the light edge.
const GREEN = '#1f4d40';
const GOLD = '#e6c77e';
const DARK = '#0e1b18';
const LIGHT = '#ffffff';

// The same shapes as MosqueGlyph.tsx.
const SHAPES = [
  'M2.5 21V10.4L3.75 7.6 5 10.4V21z',
  'M19 21V10.4L20.25 7.6 21.5 10.4V21z',
  'M6.4 21V14c0-3.6 3-5 5.6-7.8 2.6 2.8 5.6 4.2 5.6 7.8v7h-3.5v-3.1a2.1 2.1 0 0 0-4.2 0V21z',
  'M12.9 1.2a2 2 0 1 0 1.2 2.9 1.6 1.6 0 1 1-1.2-2.9z',
];
const layer = (color, stroke) =>
  `<g fill="${color}" stroke="${color}" stroke-width="${stroke}" stroke-linejoin="round">${SHAPES.map((d) => `<path d="${d}"/>`).join('')}</g>`;
const mosque = (layers) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 30 30" width="100%" height="100%"><defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy=".5" stdDeviation=".8" flood-color="#000" flood-opacity=".6"/></filter></defs><g filter="url(#s)">${layers}</g></svg>`;

const MARKERS = {
  'marker-mosque': { size: 52, svg: mosque(layer(LIGHT, 3.4) + layer(GREEN, 0.5)) },
  'marker-mosque-highlighted': { size: 68, svg: mosque(layer(LIGHT, 4) + layer(DARK, 2.2) + layer(GOLD, 0.2)) },
  'marker-reader': {
    size: 44,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44" width="100%" height="100%"><circle cx="22" cy="22" r="21" fill="${LIGHT}" opacity=".4"/><circle cx="22" cy="22" r="12.5" fill="${LIGHT}"/><circle cx="22" cy="22" r="8.5" fill="${GREEN}"/></svg>`,
  },
};

const work = mkdtempSync(join(tmpdir(), 'map-markers-'));
try {
  for (const [name, { size, svg }] of Object.entries(MARKERS)) {
    const page = join(work, `${name}.html`);
    writeFileSync(page, `<style>body{margin:0}div{width:${size}px;height:${size}px}</style><div>${svg}</div>`);
    for (const scale of [1, 2, 3]) {
      execFileSync(CHROME, [
        '--headless=new', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000',
        `--user-data-dir=${join(work, `profile-${name}-${scale}`)}`, `--force-device-scale-factor=${scale}`, `--window-size=${size},${size}`,
        `--screenshot=${join(OUT, `${name}${scale === 1 ? '' : `@${scale}x`}.png`)}`, `file://${page}`,
      ], { stdio: 'ignore', timeout: 30_000 });
    }
  }
} finally {
  rmSync(work, { force: true, recursive: true });
}
