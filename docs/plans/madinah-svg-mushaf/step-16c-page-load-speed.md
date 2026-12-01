# Step 16 C — Mushaf pages load faster (developer, 1 Dec 2026)

The developer: «loading new pages is slow… can we make it faster?» On the iPhone 17 Pro simulator, a page scrolled into view shows `MushafPageSkeleton` (grey bars) for a noticeable time. Pages are the Madinah SVG pages (`MushafSvgList`). With word data at 100% they are tall spread pages (`loader.spread`, `spreadPicture`, ADR 0090 item 18).

## Measure first

Before changing anything, find where the time goes, per page: TQP inflate and decode (`loadPageModel`), `pageData` and layout input, `spreadPage`, unit paths (`buildRunsPath` per unit), recording the picture, and the React re-render after `changed()`.
- Add a dev-only timing helper, behind `__DEV__`, that logs each stage with `performance.now()`. Remove it before you finish, or keep it off by default.
- You can't run the simulator (the developer is using it). Estimate from the code and from jest micro-benchmarks on the fixture pages in `mushaf-svg/__fixtures__/tqp`. Say plainly which numbers are estimates.

## Likely causes (check each; don't assume)

1. **Idle starvation.** `prefetch` → `pump` → `requestIdleCallback` (`useMushafPageLoader.ts:292-320`) loads one page per idle task. While the list scrolls, the JS thread is rarely idle, so the next page decodes only when the scroll stops. Consider `requestIdleCallback(cb, { timeout })` so loads still run under scroll, or a short `setTimeout` chain. Keep one page per task, so a frame never inflates two pages.
2. **Shallow prefetch.** `prefetchAround` (`MushafSvgList.tsx`) reaches 1–4 pages ahead in the scroll direction. Tall pages are taller, so a fling crosses pages faster. Measure the right depth against the caches (`PAGE_MODEL_CACHE` 12, `PAGE_DATA_CAPACITY` 16, `DECODED_CAPACITY` 4, `PageUnitPathCache` 4 pages); a cache smaller than the prefetch window thrashes.
3. **Spread pictures are built during render.** `zoomedOf` → `spreadPicture` builds one `buildRunsPath` per unit (about 1,000 per page) and records the picture inside the row's render. Two possible fixes:
   - Build the spread layout and the ink picture in the same idle task as the model load, when the list is tall. The loader needs the current `unitsHeight` (e.g. `loader.setSpreadHeight(h)` from the list).
   - Group the runs by placed transform. All words on one printed line share one `dy` in a spread page, so build **one path per line** (plus one per block and per hizb) with `buildRunsPath(decoded, table, allRunsOfThatLine)` and one matrix. That makes about 20 paths instead of about 1,000. It must draw the same ink as today: add a test that the runs drawn per page are the same set as the per-unit version.
4. **Whole-list re-render per load.** `load()` calls `changed()`, which bumps `loader.version` in `extraData`, so every mounted row re-renders on every page load. Consider letting a row subscribe to its own page's readiness, or bumping only when a mounted page changes.
5. **`drawDistance`** is one page height. Consider 1.5–2 tall pages if memory allows (each picture is a Skia picture, not a bitmap).

6. **Blank page, no skeleton (developer, same day: «sometimes it's not having the loading skeleton and it's a blank screen»).** Find which case it is:
   - FlashList hasn't mounted the row yet: unrendered space past `drawDistance` during a fast scroll. A wrong `overrideItemLayout` or estimated size makes this worse with tall pages.
   - The row is mounted but draws nothing. Candidates:
     - the Skia `Canvas` slices before their first paint;
     - `zoomed` non-null with a null picture;
     - a page whose `spread` is null drawn centred at 0 height;
     - an appear animation (`appearStyle`) still at opacity 0.
   - Whatever the cause, a page that isn't drawn yet must show `MushafPageSkeleton` at its full row height, never an empty surface. Add a test for each case you fix.

Pick the changes the measurements support, smallest first. Don't change what the user sees: same ink, same geometry, same skeleton when a page really isn't ready. Zoom above 100% and the printed path must keep working. Apply any shared speed-up (idle timeout, prefetch, per-row readiness) to them too.

## Gates

Run from `apps/mobile`, never two jest runs at once:

```bash
pkill -f jest; npm run lint && npx tsc --noEmit
npx jest src/features/reader --maxWorkers=2
```

- Never format with prettier.
- Don't commit, don't run the full suite, don't touch the simulator.

Report back: the measured or estimated cost per stage, before and after; what you changed and why; and the gate output.
