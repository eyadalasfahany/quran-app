# Step 16 B — Full-height Mushaf pages, scrolling freely with dividers (ADR 0104 item 4, ADR 0090 item 18)

> **Changed by the developer, 1 Dec 2026:** no page-by-page snapping, and the page dividers stay. Part 2 below is the revised version.

Scope: mobile only, Madinah pages (`MushafSvgList`). The Tanzil fallback (`HafsMushafList`) and zoom above 100% are unchanged. Frame: `screens/frames/core/MushafImmersive.html`. Read ADR 0104 and ADR 0090 item 18 first. Do part 1, run its tests, then part 2.

## Part 1 — `spreadPage` (pure) and the loader

### 1a. `src/features/reader/mushaf-svg/spread-layout.ts` (new)

```ts
import { type LayoutInput, type PageLayout } from './rewrap-layout';
/**
 * The printed page made taller: every unit keeps its printed x and size and moves down only, so the text fills
 * `unitsHeight` (page units; the printed page is 345 × 550). `centreOnly` (pages 1 and 2) moves everything by the same
 * amount, centring the page.
 */
export function spreadPage(input: LayoutInput, unitsHeight: number, centreOnly: boolean): PageLayout;
```

Exact rules (page units; `PRINTED_WIDTH = 345`, `PRINTED_HEIGHT = 550`):
- `extra = Math.max(0, unitsHeight - 550)`.
- A word's line centre: `c(L) = (band.y0 + band.y1) / 2`, where `band = input.bands.get(L)` or, when missing, `{ y0: min box.y0, y1: max box.y1 }` over the words with `word.line === L` (the same fallback as `layoutPage`'s `bandOf`).
- A block's centre: `(bounds.y0 + bounds.y1) / 2`.
- `first` = the smallest of all line centres and block centres; `last` = the largest.
- `map(c)`: if `centreOnly` or `last - first < 1e-9` → `c + extra / 2`; otherwise `first + (c - first) * (last - first + extra) / (last - first)`. So the first line stays where it is printed, the last one moves down by `extra`, and the slots between spread evenly. Margins above the first line and below the last are unchanged.
- `dy(c) = map(c) - c`.
- `placed`:
  - every word: `{ unit: word, dx: 0, dy: dy(c(word.line)), scale: 1, cx: (box.x0 + box.x1) / 2, cy: c(word.line) }`. All words of one line share one `dy` (never per word: their centres differ).
  - every block: `{ unit: block, dx: 0, dy: dy(blockCentre), scale: 1, cx, cy }` (its own centre).
  - every hizb: pick its anchor word exactly as `layoutPage` does (copy that loop: same surah and ayah if any, else any word; nearest by box gap; ties to the larger `x0`); `dy` = the anchor word's line `dy`; `dx: 0`, `scale: 1`. A hizb with no words on the page: `dy` = `dy(hizb centre)`.
  - Every input unit appears in `placed` exactly once (`placed.length === words.length + blocks.length + (hizbs?.length ?? 0)`). Sajda lines and ayah ornaments travel inside their word's runs (`runsOf`); nothing else to place.
- `lines`: the distinct word lines sorted by `band.y0` (then line number); line `k` gets `{ y0: band.y0 + dy, y1: band.y1 + dy, wordRects }`, and each word on it adds one `WordBox` per covered position (`for p in 0 … covers − 1`, `position: word.position + p`), its `box` translated by `dy`, with `line: k`. `wordRect(s, a, p)` looks them up (same key form as `layoutPage`).
- `regions`: for each ayah, per laid line `k`, the union of `extentOf(word)` (the box, joined with `mark.bounds` when there is a mark) translated by `dy`. Build the `PageRegionGeometry` list exactly as the end of `layoutPage` does. **Extract that tail into an exported helper in `rewrap-layout.ts`** (e.g. `regionsFrom(regionRects, continuing)`), call it from both, and export `extentOf` too; `layoutPage`'s output must not change (its tests must still pass untouched).
- `unitsWidth: 345`, `unitsHeight: Math.max(550, unitsHeight)`.

### 1b. `src/features/reader/mushaf-svg/spread-layout.test.ts` (new)

Build small synthetic `LayoutInput`s the way `rewrap-layout.test.ts` does (copy its helpers). Cover:
1. Every placed unit has `dx === 0` and `scale === 1`, and each input unit is placed exactly once.
2. All words on one line share `dy`; the first line's `dy` is 0 and the last line's is `extra`; the line slots in between are evenly spread (a 3-line input with centres 20, 56.3, 92.6 and `extra` 30 gives `dy` 0, 15, 30).
3. A block between two lines moves by `dy(its centre)`.
4. A hizb moves with its anchor word's line.
5. `centreOnly`: every `dy` is `extra / 2`.
6. `unitsHeight` ≤ 550: every `dy` is 0 and `unitsHeight` is 550.
7. `lines`, `wordRect` (a word with `covers: 2` gives both positions) and `regions` are the printed rectangles moved by their line's `dy`; a mark is inside its ayah's region.

### 1c. `src/features/reader/mushaf-svg/useMushafPageLoader.ts`

Add to `MushafPageState` and to the `MushafPageLoader` interface:
- `spread(page: number, unitsHeight: number): PageLayout | null` — `null` when the page has no layout input or it has no words and no blocks (same test as `layout()`). Otherwise `spreadPage(input, unitsHeight, page <= 2)`, cached per page in its own `Map` (capacity `LAYOUT_CAPACITY`); a different `unitsHeight` clears that map and the spread pictures.
- `spreadPicture(page: number, unitsHeight: number, colour: string): SkPicture | null` — exactly like `zoomedPicture`, but from `spread(...)` and stored in a **second** `ZoomPictureCache` instance (pass `unitsHeight` as its numeric key), so zoom and spread pictures never collide.
- `clearPictures` / the reset paths that clear `zoomPictures` also clear the spread caches.
- Add tests next to the existing loader tests: `spread` is null without layout input; it is cached for one height and rebuilt for another.

## Part 2 — tall pages in the list (free scroll, dividers kept)

### 2a. `src/features/reader/MushafSvgList.tsx`

- New prop `spread?: boolean` (default false): the pack has word data (ReaderScreen passes `zoomOn`).
- Measure the outer View's height too (`columnHeight` next to `columnWidth`).
- `const tall = spread && zoom === 1 && viewport !== null && viewport > pageHeightFor(pageWidth) + 1`, with `viewport = columnHeight - topInset - bottomInset - contentBottomInset`. Geometry decides, never the orientation or the device.
- When `tall`:
  - The page artwork is exactly `viewport` tall: `unitsHeight = 345 * viewport / pageWidth`; `layoutOf` → `loader.spread(page, unitsHeight)`, `zoomedOf` → `loader.spreadPicture(...)`. A page whose `spread` is null draws the printed page centred in a `viewport`-tall box; the error state is `viewport` tall.
  - The `PageDivider` before each page stays. No `pagingEnabled`; list padding unchanged.
  - Anchor scroll and `useBoxFollow` unchanged: they read the spread geometry through `regionsOf`, `unitsOf` and `wordBoxesOf`.
  - Every 100%-height use of `pageHeightFor(pageWidth)` (drawDistance, error height, `artworkTopIn` fallback) uses the tall height.
  - `geometryKey` and `extraData` include `tall` (and `viewport`).
- When not `tall`, everything stays exactly as today.

### 2b. `ReaderScreen` passes `spread={zoomOn}` to `MushafSvgContainer` only.

### 2c. Tests in `MushafSvgList.test.tsx`

1. Tall: dividers present, no `pagingEnabled`, the page gets `zoomed.layout.unitsHeight === 345 * viewport / pageWidth`.
2. Not tall when `spread` is false, zoom above 1, or a landscape viewport shorter than the page: the printed page (`zoomed` null at zoom 1).
3. A page without a spread layout is drawn centred.
4. The anchor scroll's `viewOffset` is the divider plus the ayah's line offset in the spread geometry.

## Gates (from `apps/mobile`; never two jest runs at once)

```bash
pkill -f jest; npm run lint && npx tsc --noEmit
npx jest src/features/reader --maxWorkers=2
```
Report exact counts. Do not format files with prettier (the project does not use it). Do not commit, do not run the full suite, do not touch the simulator.
