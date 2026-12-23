// Loads the Madinah pages a list shows: each page's model, regions and word boxes, and its pictures (ADR 0090 decision
// 8). Loads run one page per idle task, nearest first, so a page is never inflated inside a scroll frame.
import type { SkPicture } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';

import type { SvgMushafKey, SvgMushafPackReader, SvgMushafTajweedReader, SvgMushafTajweedRun, WordBox } from '@/core/mushaf-pack';

import { buildLayoutInput } from './layout-input';
import { PAGE_VIEWBOX } from './page-layout';
import { buildRegionGeometry, type PageRegionGeometry } from './region-geometry';
import {
  buildRunsPath,
  PagePictureCache,
  PageUnitPathCache,
  recordTajweedPicture,
  recordZoomPicture,
  type PlacedPath,
  ZoomPictureCache,
} from './page-picture';
import { loadPageModel, PAGE_MODEL_CACHE, PageModelCache } from './page-source';
import { layoutPage, matrixOf, runsOf, type LayoutInput, type PageLayout, type Placed } from './rewrap-layout';
import { spreadPage } from './spread-layout';
import type { SvgPageModel } from './svg-page-model';
import { decodeTqp, type TqpDecoded } from './tqp-decoder';
import { splitSubpaths, type SubpathTable } from './tqp-subpaths';
import { tajweedItems } from './tajweed-layer';

/** Regions and boxes are small; this many pages' worth stays in memory. */
const PAGE_DATA_CAPACITY = 16;
/** Decoded pages kept for the zoom (their word paths are cached separately, for four pages). */
const DECODED_CAPACITY = 4;
/** Laid-out pages kept for the current zoom. */
const LAYOUT_CAPACITY = 16;
/** An idle load still runs this long after it is asked for: a scrolling list leaves the JS thread few idle slots. */
export const IDLE_LOAD_TIMEOUT_MS = 50;
/** Spread and zoomed pictures kept, per page and colour: the prefetched and mounted pages' ink, plus the light word's. */
const PLACED_PICTURE_CAPACITY = 24;
const EMPTY_HIZB_AYAH_KEYS: ReadonlySet<string> = new Set();

/**
 * What the list draws now, so an idle load records the right picture: the ink and light-word colours, the spread height
 * (0 when the pages are not tall) and the zoom. Without an ink, a load only inflates the page.
 */
export type MushafPageView = {
  ink: string | null;
  light: string | null;
  spreadHeight: number;
  zoom: number;
  /** The tajweed palette (one colour per tajweed colour index, the pack's order), or null when the colours are off. */
  tajweed: readonly (string | null)[] | null;
};

export type MushafPageLoader = {
  model: (page: number) => SvgPageModel | null;
  regions: (page: number) => PageRegionGeometry[];
  wordBoxes: (page: number) => WordBox[];
  /**
   * The page's picture in one colour for the current view (printed, spread or zoomed), or null until an idle load has
   * recorded it. Never records: a row's render only reads it.
   */
  picture: (page: number, colour: string) => SkPicture | null;
  /** Sets what the list draws now (called while the list renders; it only stores the view). */
  configure: (view: MushafPageView) => void;
  /** The pages whose light-word picture an idle task records ahead of the pill (the recited page and the next). */
  setLightPages: (pages: readonly number[]) => void;
  /** A row listens to its own page: the callback runs when that page loads, fails or gets a picture. Mounts the page. */
  subscribe: (page: number, listener: () => void) => () => void;
  /** Changes whenever the page's listeners are called (useSyncExternalStore's snapshot). */
  revision: (page: number) => number;
  /** A mounted row that is not drawn yet asks for its idle load (mounted pages go first). */
  want: () => void;
  error: (page: number) => boolean;
  retry: (page: number) => void;
  /** Queues the pages for an idle load, in the order given (nearest first). */
  prefetch: (pages: readonly number[]) => void;
  /** Drops the pictures (on a theme change); the paths stay. */
  clearPictures: () => void;
  /** The page laid out at a zoom above 1 (rewrap-layout.ts), or null: the page then draws at 100%. */
  layout: (page: number, zoom: number) => PageLayout | null;
  /** The zoomed picture of a page in one colour, or null when the page has no layout at this zoom. */
  zoomedPicture: (page: number, zoom: number, colour: string) => SkPicture | null;
  /** Queues the layouts of the pages for idle tasks, in the order given (nearest first). */
  prefetchLayouts: (pages: readonly number[], zoom: number) => void;
  /** The page made `unitsHeight` tall with its lines spread apart (spread-layout.ts), or null: the page then draws as printed. */
  spread: (page: number, unitsHeight: number) => PageLayout | null;
  /** The spread picture of a page in one colour, or null when the page has no spread layout. Records it when missing. */
  spreadPicture: (page: number, unitsHeight: number, colour: string) => SkPicture | null;
  /** Pack hizb ornaments on this page (`surah:ayah` keys). Used to skip synthetic rub-end marks. */
  hizbAyahKeys: (page: number) => ReadonlySet<string>;
  /**
   * The page's tajweed colour picture for the current view (printed, zoomed or spread, in the view's palette), or null
   * until an idle load has recorded it, or when the colours are off. Never records: a row's render only reads it.
   */
  tajweedPicture: (page: number) => SkPicture | null;
};

type PageData = { regions: PageRegionGeometry[]; wordBoxes: WordBox[]; layoutInput: LayoutInput | null };

/** A tajweed page as the zoom and the colours read it: its decoded commands, subpath table and colour runs. */
type TajweedPage = { decoded: TqpDecoded; table: SubpathTable; runs: SvgMushafTajweedRun[] };

/** The caches of one pack and one riwayah. A new reader or riwayah gets a new one, so nothing is shared. */
class MushafPageState {
  readonly models = new PageModelCache(PAGE_MODEL_CACHE);
  readonly pictures = new PagePictureCache(PAGE_MODEL_CACHE);
  private readonly data = new Map<number, PageData>();
  private readonly failed = new Set<number>();
  private queue: number[] = [];
  private scheduled = false;
  private readonly decoded = new Map<number, { decoded: TqpDecoded; table: SubpathTable }>();
  private readonly unitPaths = new PageUnitPathCache(4);
  private readonly zoomPictures = new ZoomPictureCache(PLACED_PICTURE_CAPACITY);
  private readonly layouts = new Map<number, PageLayout>();
  private layoutZoom = 1;
  private readonly spreadPictures = new ZoomPictureCache(PLACED_PICTURE_CAPACITY);
  private readonly spreads = new Map<number, PageLayout>();
  private spreadHeight = 0;
  private view: MushafPageView = { ink: null, light: null, spreadHeight: 0, zoom: 1, tajweed: null };
  // The tajweed colours (ADR 0121 Part B): the installed pack, its decoded pages, and the pictures per view and palette.
  private tajweedReader: SvgMushafTajweedReader | null = null;
  private readonly tajweedDecoded = new Map<number, TajweedPage>();
  private readonly tajweedFailed = new Set<number>();
  private readonly tajweedPictures = new ZoomPictureCache(PLACED_PICTURE_CAPACITY);
  private tajweedViewKey = 0;
  private lightPages: readonly number[] = [];
  private readonly listeners = new Map<number, Set<() => void>>();
  private readonly revisions = new Map<number, number>();
  private revisionCount = 0;
  private disposed = false;

  constructor(
    private readonly reader: SvgMushafPackReader,
    private readonly mushafKey: SvgMushafKey,
  ) {}

  private idOf(page: number): string {
    return `${this.mushafKey}:${page}`;
  }

  isFailed(page: number): boolean {
    return this.failed.has(page);
  }

  model(page: number): SvgPageModel | null {
    return this.models.get(this.idOf(page)) ?? null;
  }

  /**
   * The page's viewBox origin, read from the pack without inflating the page: a row asks for it while rendering, and the
   * inflate belongs to the idle load (which then repaints the row). A page that cannot be read keeps the zero origin.
   */
  private originOf(page: number): { x: number; y: number } {
    try {
      return this.model(page)?.origin ?? this.reader.getPage(page)?.origin ?? { x: 0, y: 0 };
    } catch {
      return { x: 0, y: 0 };
    }
  }

  // Read-only: never build pageData here. A skeleton row must not touch the pack while rendering.
  hizbAyahKeys(page: number): ReadonlySet<string> {
    const hizbs = this.data.get(page)?.layoutInput?.hizbs;
    if (hizbs === undefined || hizbs.length === 0) {
      return EMPTY_HIZB_AYAH_KEYS;
    }
    return new Set(hizbs.map((hizb) => `${hizb.surah}:${hizb.ayah}`));
  }

  pageData(page: number): PageData {
    const cached = this.data.get(page);
    if (cached !== undefined) {
      return cached;
    }
    // Regions and boxes are in the raw viewBox space; the pictures are baked to zero. The origin comes from the pack page.
    const origin = this.originOf(page);
    const rawRegions = this.reader.regionsForPage(page);
    const built: PageData = {
      layoutInput: this.reader.hasWordContours
        ? buildLayoutInput({
            blocks: this.reader.contourBlocksForPage(page),
            boxes: this.reader.wordBoxesForPage(page),
            continuing: new Set(rawRegions.filter((region) => region.labelX === null).map((region) => `${region.surah}:${region.ayah}`)),
            origin,
            runs: this.reader.wordContoursForPage(page),
          })
        : null,
      regions: buildRegionGeometry(rawRegions, origin),
      wordBoxes: this.reader.wordBoxesForPage(page).map((box) => ({
        ...box,
        x0: box.x0 - origin.x,
        x1: box.x1 - origin.x,
        y0: box.y0 - origin.y,
        y1: box.y1 - origin.y,
      })),
    };
    this.data.set(page, built);
    if (this.data.size > PAGE_DATA_CAPACITY) {
      this.data.delete(this.data.keys().next().value!);
    }
    return built;
  }

  /** The page decoded for the zoom (its commands and subpath table), kept for the last few pages. Null when it cannot be read. */
  private decodedOf(page: number): { decoded: TqpDecoded; table: SubpathTable } | null {
    const cached = this.decoded.get(page);
    if (cached !== undefined) {
      return cached;
    }
    try {
      // The 100% model already holds the decode when the page is loaded: no second inflate.
      const stored = this.model(page)?.decoded === undefined ? this.reader.getPage(page) : null;
      const decoded = this.model(page)?.decoded ?? (stored === null ? null : decodeTqp(stored.blob));
      if (decoded === null) {
        return null;
      }
      const entry = { decoded, table: splitSubpaths(decoded) };
      this.decoded.set(page, entry);
      if (this.decoded.size > DECODED_CAPACITY) {
        this.decoded.delete(this.decoded.keys().next().value!);
      }
      return entry;
    } catch {
      return null;
    }
  }

  /**
   * The page laid out at `zoom` (B2). Zoom 1 is never laid out: the printed page is drawn. A zoom change drops the layouts
   * and the pictures of the other zooms. Null when the page has no word contours.
   */
  layout(page: number, zoom: number): PageLayout | null {
    if (zoom <= 1) {
      return null;
    }
    const input = this.layoutInputOf(page);
    if (input === null) {
      return null;
    }
    if (zoom !== this.layoutZoom) {
      this.layouts.clear();
      this.layoutZoom = zoom;
      this.zoomPictures.clearZoom(zoom);
    }
    const hit = this.layouts.get(page);
    if (hit !== undefined) {
      return hit;
    }
    const built = layoutPage(input, zoom);
    this.layouts.set(page, built);
    if (this.layouts.size > LAYOUT_CAPACITY) {
      this.layouts.delete(this.layouts.keys().next().value!);
    }
    return built;
  }

  /** The page's layout input, or null when it has none or it has no words and no blocks. */
  private layoutInputOf(page: number): LayoutInput | null {
    const input = this.pageData(page).layoutInput;
    return input === null || (input.words.length === 0 && input.blocks.length === 0) ? null : input;
  }

  /** The page spread to `unitsHeight` (ADR 0090 item 18); pages 1 and 2 are centred. A height change drops the others. */
  spread(page: number, unitsHeight: number): PageLayout | null {
    const input = this.layoutInputOf(page);
    if (input === null) {
      return null;
    }
    if (unitsHeight !== this.spreadHeight) {
      this.spreads.clear();
      this.spreadHeight = unitsHeight;
      this.spreadPictures.clear();
    }
    const hit = this.spreads.get(page);
    if (hit !== undefined) {
      return hit;
    }
    const built = spreadPage(input, unitsHeight, page <= 2);
    this.spreads.set(page, built);
    if (this.spreads.size > LAYOUT_CAPACITY) {
      this.spreads.delete(this.spreads.keys().next().value!);
    }
    return built;
  }

  zoomedPicture(page: number, zoom: number, colour: string): SkPicture | null {
    return this.placedPicture(this.zoomPictures, page, zoom, this.layout(page, zoom), colour, true);
  }

  spreadPicture(page: number, unitsHeight: number, colour: string): SkPicture | null {
    return this.placedPicture(this.spreadPictures, page, unitsHeight, this.spread(page, unitsHeight), colour, true);
  }

  configure(view: MushafPageView): void {
    this.view = view;
  }

  /**
   * Points the colours at the installed tajweed pack (null: none). A new pack drops what the old one drew, and the rows
   * listening to the pages are told, so the idle loads record the new colours.
   */
  setTajweedReader(reader: SvgMushafTajweedReader | null): void {
    if (reader === this.tajweedReader) {
      return;
    }
    this.tajweedReader = reader;
    this.tajweedDecoded.clear();
    this.tajweedFailed.clear();
    this.tajweedPictures.clear();
    for (const page of this.listeners.keys()) {
      this.notify(page);
    }
    this.schedule();
  }

  /** The page decoded for the colours (its commands, subpath table and runs), kept for the last few pages. Null when it cannot be read. */
  private tajweedDataOf(page: number): TajweedPage | null {
    const cached = this.tajweedDecoded.get(page);
    if (cached !== undefined) {
      return cached;
    }
    const reader = this.tajweedReader;
    if (reader === null) {
      return null;
    }
    try {
      const stored = reader.getPage(page);
      if (stored === null) {
        return null;
      }
      const decoded = decodeTqp(stored.blob);
      const entry: TajweedPage = { decoded, runs: reader.runsForPage(page), table: splitSubpaths(decoded) };
      this.tajweedDecoded.set(page, entry);
      if (this.tajweedDecoded.size > DECODED_CAPACITY) {
        this.tajweedDecoded.delete(this.tajweedDecoded.keys().next().value!);
      }
      return entry;
    } catch {
      return null;
    }
  }

  /**
   * The layout the view draws the page with: null for printed, undefined when it is not laid out yet (a read does not lay
   * out; the idle load does).
   */
  private viewLayoutOf(page: number, layoutable: boolean, spread: boolean, build: boolean): PageLayout | null | undefined {
    const { spreadHeight, zoom } = this.view;
    if (!layoutable) {
      return null;
    }
    if (build) {
      return spread ? this.spread(page, spreadHeight) : this.layout(page, zoom);
    }
    if (spread) {
      return this.spreadHeight === spreadHeight ? this.spreads.get(page) : undefined;
    }
    return this.layoutZoom === zoom ? this.layouts.get(page) : undefined;
  }

  /**
   * The tajweed picture of a loaded page for the current view, in the view's palette. Recorded only when `build` (an idle
   * load); otherwise only read. The colours follow the ink's view: a page the list draws printed gets printed colours.
   * A page whose colours cannot be drawn is not retried: it draws without them.
   */
  private tajweedPictureOf(page: number, build: boolean): SkPicture | null {
    const palette = this.view.tajweed;
    if (palette === null || this.tajweedReader === null || this.tajweedFailed.has(page) || this.model(page) === null) {
      return null;
    }
    const { spreadHeight, zoom } = this.view;
    const layoutable = (spreadHeight > 0 || zoom > 1) && this.layoutInputOf(page) !== null;
    const spread = layoutable && spreadHeight > 0;
    const layout = this.viewLayoutOf(page, layoutable, spread, build);
    if (layout === undefined || (layoutable && layout === null)) {
      return null;
    }
    const viewKey = !layoutable ? 0 : spread ? -spreadHeight : zoom;
    if (viewKey !== this.tajweedViewKey) {
      this.tajweedPictures.clearZoom(viewKey);
      this.tajweedViewKey = viewKey;
    }
    const paletteKey = palette.join(',');
    if (!build) {
      return this.tajweedPictures.peek(this.idOf(page), viewKey, paletteKey);
    }
    try {
      const picture = this.tajweedPictures.picture(this.idOf(page), viewKey, paletteKey, () => this.recordTajweed(page, layout, palette));
      if (picture === null) {
        this.tajweedFailed.add(page);
      }
      return picture;
    } catch {
      this.tajweedFailed.add(page);
      return null;
    }
  }

  /** One tajweed picture: the colour groups of the page on its printed or laid-out units. Null when the page cannot be read. */
  private recordTajweed(page: number, layout: PageLayout | null, palette: readonly (string | null)[]): SkPicture | null {
    const data = this.tajweedDataOf(page);
    if (data === null) {
      return null;
    }
    return recordTajweedPicture(
      tajweedItems(data.decoded, data.table, data.runs, layout),
      layout?.unitsWidth ?? PAGE_VIEWBOX.width,
      layout?.unitsHeight ?? PAGE_VIEWBOX.height,
      palette,
    );
  }

  tajweedPicture(page: number): SkPicture | null {
    return this.tajweedPictureOf(page, false);
  }

  /** The page still needs its tajweed picture for the view: the colours are on, and it is not recorded yet. */
  private needsTajweed(page: number): boolean {
    return this.view.tajweed !== null && this.tajweedReader !== null && !this.tajweedFailed.has(page) && this.tajweedPictureOf(page, false) === null;
  }

  setLightPages(pages: readonly number[]): void {
    this.lightPages = pages;
    this.schedule();
  }

  /**
   * The current view's picture of a loaded page in `colour`: spread when tall, zoomed above 100%, else printed (also a
   * page without word data, as the list draws it). `build` lays out and records a missing one (idle tasks only);
   * otherwise it is only read, and a page not laid out yet has no picture either.
   */
  viewPicture(page: number, colour: string, build: boolean): SkPicture | null {
    const model = this.model(page);
    if (model === null) {
      return null;
    }
    const { spreadHeight, zoom } = this.view;
    if ((spreadHeight > 0 || zoom > 1) && this.layoutInputOf(page) !== null) {
      const spread = spreadHeight > 0;
      const layout = build
        ? spread
          ? this.spread(page, spreadHeight)
          : this.layout(page, zoom)
        : spread
          ? this.spreadHeight === spreadHeight ? this.spreads.get(page) : undefined
          : this.layoutZoom === zoom ? this.layouts.get(page) : undefined;
      return layout === undefined
        ? null
        : this.placedPicture(spread ? this.spreadPictures : this.zoomPictures, page, spread ? spreadHeight : zoom, layout, colour, build);
    }
    return build ? this.pictures.picture(this.idOf(page), model, colour) : this.pictures.peek(this.idOf(page), colour);
  }

  /** A laid-out page's picture in one colour, cached in `cache` under `key` (the zoom, or the spread height). */
  private placedPicture(
    cache: ZoomPictureCache,
    page: number,
    key: number,
    layout: PageLayout | null,
    colour: string,
    build: boolean,
  ): SkPicture | null {
    if (layout === null) {
      return null;
    }
    if (!build) {
      return cache.peek(this.idOf(page), key, colour);
    }
    // Decoded only on a picture miss: a repaint of a recorded page never splits its subpaths again.
    return cache.picture(this.idOf(page), key, colour, () => {
      const decoded = this.decodedOf(page);
      if (decoded === null) {
        return null;
      }
      const paths = this.unitPaths.pagePaths(this.idOf(page));
      const items: PlacedPath[] = layout.placed.map((placed) => ({
        matrix: matrixOf(placed),
        path: this.pathOf(paths, placed, decoded),
      }));
      return recordZoomPicture(items, layout.unitsWidth, layout.unitsHeight, colour);
    });
  }

  /** The word path of a placed unit (its runs in page units), cached per page. */
  private pathOf(paths: Map<string, ReturnType<typeof buildRunsPath>>, placed: Placed, decoded: { decoded: TqpDecoded; table: SubpathTable }) {
    const unit = placed.unit;
    const key =
      'box' in unit
        ? `w${unit.surah}:${unit.ayah}:${unit.position}`
        : 'surah' in unit
          ? `h${unit.first}:${unit.count}`
          : `b${unit.first}:${unit.count}`;
    const hit = paths.get(key);
    if (hit !== undefined) {
      return hit;
    }
    const built = buildRunsPath(decoded.decoded, decoded.table, runsOf(unit));
    paths.set(key, built);
    return built;
  }

  prefetchLayouts(pages: readonly number[], zoom: number): void {
    for (const page of pages) {
      requestIdleCallback(
        () => {
          this.layout(page, zoom);
        },
        { timeout: IDLE_LOAD_TIMEOUT_MS },
      );
    }
  }

  /**
   * Inflates and parses one page, then records its ink picture for the current view, or records that it failed. A page
   * whose picture cannot be drawn fails too: it shows its error row, never a skeleton forever.
   */
  load(page: number): void {
    try {
      loadPageModel(this.reader, this.idOf(page), page, this.models);
      this.pageData(page);
      this.failed.delete(page);
      if (this.view.ink !== null && this.viewPicture(page, this.view.ink, true) === null) {
        this.failed.add(page);
      }
    } catch {
      this.failed.add(page);
    }
    // The colours follow the ink, in the same idle task; a page that failed draws its error row, not colours.
    if (!this.failed.has(page)) {
      try {
        this.tajweedPictureOf(page, true);
      } catch {
        // The colours are an extra layer: a page whose colours cannot be drawn still draws its ink, and its rows must
        // still be told it loaded. Marked failed, so no idle slot retries the colours forever.
        this.tajweedFailed.add(page);
      }
    }
    this.notify(page);
  }

  /**
   * Records the light word's picture of a drawn page (the pill's clip shows it over the brand surface). One attempt: a
   * page whose light picture cannot be drawn leaves the list, so no idle slot retries it forever.
   */
  private loadLight(page: number): void {
    let picture: SkPicture | null = null;
    try {
      picture = this.viewPicture(page, this.view.light!, true);
    } catch {
      // The pill still draws, without the light word.
    }
    if (picture === null) {
      this.lightPages = this.lightPages.filter((item) => item !== page);
    }
    this.notify(page);
  }

  retry(page: number): void {
    this.models.delete(this.idOf(page));
    this.failed.delete(page);
    this.load(page);
  }

  /**
   * The page still needs its idle load for the current view: not inflated, or its ink picture not recorded (evicted,
   * dropped by a theme change, or a new spread height or zoom). A failed page needs none: its error row shows.
   */
  private needsLoad(page: number): boolean {
    if (this.failed.has(page)) {
      return false;
    }
    if (this.model(page) === null) {
      return true;
    }
    return (this.view.ink !== null && this.viewPicture(page, this.view.ink, false) === null) || this.needsTajweed(page);
  }

  private needsLight(page: number): boolean {
    const { light } = this.view;
    return light !== null && this.model(page) !== null && !this.failed.has(page) && !this.needsLoad(page) && this.viewPicture(page, light, false) === null;
  }

  private hasRow(page: number): boolean {
    return (this.listeners.get(page)?.size ?? 0) > 0;
  }

  /**
   * The next idle task: a mounted page first (in prefetch order, then any), so a row on screen never waits for the
   * viewability report; then the recited page's light word; then the prefetched pages.
   */
  private nextTask(): { page: number; light: boolean } | null {
    const mounted =
      this.queue.find((page) => this.hasRow(page) && this.needsLoad(page)) ??
      [...this.listeners.keys()].find((page) => this.hasRow(page) && this.needsLoad(page));
    if (mounted !== undefined) {
      return { light: false, page: mounted };
    }
    const light = this.lightPages.find((page) => this.needsLight(page));
    if (light !== undefined) {
      return { light: true, page: light };
    }
    const queued = this.queue.find((page) => this.needsLoad(page));
    return queued === undefined ? null : { light: false, page: queued };
  }

  prefetch(pages: readonly number[]): void {
    // The newest request wins: pages a fling has already passed are not decoded.
    this.queue = [...pages];
    this.schedule();
  }

  /** One page per idle task: a load never shares a task with another page. */
  private schedule(): void {
    if (this.scheduled || this.disposed || this.nextTask() === null) {
      return;
    }
    this.scheduled = true;
    // requestIdleCallback: React Native 0.88 has removed InteractionManager.
    requestIdleCallback(
      () => {
        this.scheduled = false;
        if (this.disposed) {
          return;
        }
        // A page whose load throws shows its error row and is told so; the queue then goes on to the next page, so no
        // page waits for an unrelated re-render and none is retried forever.
        let task: { page: number; light: boolean } | null = null;
        try {
          task = this.nextTask();
          if (task !== null) {
            const { page } = task;
            this.queue = this.queue.filter((item) => item !== page);
            if (task.light) {
              this.loadLight(page);
            } else {
              this.load(page);
            }
          }
        } catch {
          if (task === null) {
            return;
          }
          this.failed.add(task.page);
          this.queue = this.queue.filter((item) => item !== task!.page);
          this.notify(task.page);
        }
        this.schedule();
      },
      { timeout: IDLE_LOAD_TIMEOUT_MS },
    );
  }

  want(): void {
    this.schedule();
  }

  subscribe(page: number, listener: () => void): () => void {
    let listeners = this.listeners.get(page);
    if (listeners === undefined) {
      listeners = new Set();
      this.listeners.set(page, listeners);
    }
    listeners.add(listener);
    this.schedule();
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0 && this.listeners.get(page) === listeners) {
        this.listeners.delete(page);
      }
    };
  }

  revision(page: number): number {
    return this.revisions.get(page) ?? 0;
  }

  /** Repaints only the rows of this page. */
  private notify(page: number): void {
    this.revisionCount += 1;
    this.revisions.set(page, this.revisionCount);
    for (const listener of [...(this.listeners.get(page) ?? [])]) {
      listener();
    }
  }

  clearZoomPictures(): void {
    this.zoomPictures.clear();
    this.spreadPictures.clear();
    this.tajweedPictures.clear();
  }

  revive(): void {
    this.disposed = false;
    this.schedule();
  }

  dispose(): void {
    this.disposed = true;
    this.listeners.clear();
    this.models.clear();
    this.pictures.clear();
    this.data.clear();
    this.failed.clear();
    this.queue = [];
    this.decoded.clear();
    this.layouts.clear();
    this.zoomPictures.clear();
    this.spreads.clear();
    this.spreadPictures.clear();
    this.unitPaths.clear();
    this.tajweedPictures.clear();
    this.tajweedDecoded.clear();
    this.tajweedFailed.clear();
  }
}

/**
 * The page loader of one mushaf list. `tajweedReader` is the installed tajweed colour pack (ADR 0121 Part B), or null: the
 * colours then draw only once the view has a palette (MushafPageView.tajweed).
 */
export function useMushafPageLoader(
  reader: SvgMushafPackReader,
  mushafKey: SvgMushafKey,
  tajweedReader: SvgMushafTajweedReader | null = null,
): MushafPageLoader {
  const state = useMemo(() => new MushafPageState(reader, mushafKey), [mushafKey, reader]);

  // Revived when the effect runs again on the same state (a Fast Refresh or StrictMode re-run): disposal is not final.
  useEffect(() => {
    state.revive();
    return () => state.dispose();
  }, [state]);

  useEffect(() => {
    state.setTajweedReader(tajweedReader);
  }, [state, tajweedReader]);

  // One object per pack: a load repaints only its own page's rows (subscribe), never the whole list.
  return useMemo<MushafPageLoader>(
    () => ({
      clearPictures: () => {
        state.pictures.clearPictures();
        state.clearZoomPictures();
      },
      layout: (page, zoom) => state.layout(page, zoom),
      prefetchLayouts: (pages, zoom) => state.prefetchLayouts(pages, zoom),
      zoomedPicture: (page, zoom, colour) => state.zoomedPicture(page, zoom, colour),
      configure: (view) => state.configure(view),
      error: (page) => state.isFailed(page),
      model: (page) => state.model(page),
      picture: (page, colour) => state.viewPicture(page, colour, false),
      prefetch: (pages) => state.prefetch(pages),
      regions: (page) => state.pageData(page).regions,
      retry: (page) => state.retry(page),
      spread: (page, unitsHeight) => state.spread(page, unitsHeight),
      revision: (page) => state.revision(page),
      setLightPages: (pages) => state.setLightPages(pages),
      spreadPicture: (page, unitsHeight, colour) => state.spreadPicture(page, unitsHeight, colour),
      subscribe: (page, listener) => state.subscribe(page, listener),
      want: () => state.want(),
      wordBoxes: (page) => state.pageData(page).wordBoxes,
      hizbAyahKeys: (page) => state.hizbAyahKeys(page),
      tajweedPicture: (page) => state.tajweedPicture(page),
    }),
    [state],
  );
}
