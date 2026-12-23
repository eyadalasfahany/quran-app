import { tajweedColorNames } from '@quran/design-tokens';

import type { SqlExecutor } from '@/core/db/sql-executor';

import type { PackPage } from './SvgMushafPackReader';
import {
  SVG_MUSHAF_PAGE_FORMAT,
  SVG_MUSHAF_TAJWEED_GROUP,
  SVG_MUSHAF_TAJWEED_PACK_SCHEMA,
  type SvgMushafKey,
  type SvgMushafTajweedRun,
} from './types';

type RunRow = { first: number; count: number; colour: number; surah: number; ayah: number; position: number };

/**
 * Reads one installed tajweed colour pack (ADR 0121 Part B). The pack sits beside the mushaf pack of the same riwayah:
 * its pages are the mushaf page artwork in TQP1, and `runs` says which subpaths of a page take which colour. Every method
 * runs SELECT only: the connection is opened with `PRAGMA query_only`.
 */
export class SvgMushafTajweedReader {
  readonly pageCount: number;
  /** The colour names, in the pack's order: a run's `colour` indexes this list. Always the tajweed colour names of this build. */
  readonly colours: readonly string[];
  private readonly meta: Record<string, string>;

  constructor(
    private readonly executor: SqlExecutor,
    private readonly closeConnection: () => void,
  ) {
    this.meta = Object.fromEntries(
      executor.all<{ key: string; value: string }>('SELECT key, value FROM meta').map((row) => [row.key, row.value]),
    );
    this.pageCount = Number(this.meta.page_count ?? 0);
    this.colours = parseColours(this.meta.colours);
  }

  /**
   * Throws when the file is not the tajweed pack this record names: wrong key, resource, version, schema, group, page
   * format, colours, page count or page columns. The colours must be this build's names in this build's order, because
   * a run's colour index is read against them.
   */
  verify(expected: { key: SvgMushafKey; resourceId: number; version: number }): void {
    const pagesRow = this.executor.get<{ count: number }>('SELECT COUNT(*) AS count FROM pages');
    const matches =
      this.meta.pack_schema_version === SVG_MUSHAF_TAJWEED_PACK_SCHEMA &&
      this.meta.page_format === SVG_MUSHAF_PAGE_FORMAT &&
      this.meta.group === SVG_MUSHAF_TAJWEED_GROUP &&
      this.meta.mushaf_key === expected.key &&
      this.meta.resource_id === String(expected.resourceId) &&
      this.meta.version === String(expected.version) &&
      this.pageCount > 0 &&
      pagesRow?.count === this.pageCount &&
      this.colours.length === tajweedColorNames.length &&
      this.colours.every((name, index) => name === tajweedColorNames[index]) &&
      this.hasPageOrigins();
    if (!matches) {
      throw new Error('The SVG mushaf tajweed pack does not match its record.');
    }
  }

  /** Whether the pages table carries the viewBox origin columns, as the mushaf pack's does. */
  private hasPageOrigins(): boolean {
    try {
      this.executor.get('SELECT origin_x, origin_y FROM pages LIMIT 1');
      return true;
    } catch {
      return false;
    }
  }

  /** The page's TQP1 blob and its viewBox origin, as the mushaf pack stores them. Null for a page the pack does not have. */
  getPage(page: number): PackPage | null {
    const row = this.executor.get<{ tqp: unknown; origin_x: number; origin_y: number }>(
      'SELECT tqp, origin_x, origin_y FROM pages WHERE page = ?',
      [page],
    );
    if (row === undefined) {
      return null;
    }
    const blob = row.tqp instanceof Uint8Array ? row.tqp : row.tqp instanceof ArrayBuffer ? new Uint8Array(row.tqp) : null;
    return blob === null ? null : { blob, origin: { x: Number(row.origin_x), y: Number(row.origin_y) } };
  }

  /** The colour runs of a page, ordered by their first subpath. Empty for a page without runs. */
  runsForPage(page: number): SvgMushafTajweedRun[] {
    return this.executor
      .all<RunRow>('SELECT first, count, colour, surah, ayah, position FROM runs WHERE page = ? ORDER BY first', [page])
      .map((row) => ({
        ayah: row.ayah,
        colour: row.colour,
        count: row.count,
        first: row.first,
        position: row.position,
        surah: row.surah,
      }));
  }

  close(): void {
    this.closeConnection();
  }
}

/** The colours meta value, a JSON array of names. Anything else reads as no colours (verify then refuses the pack). */
function parseColours(raw: string | undefined): readonly string[] {
  if (raw === undefined) {
    return [];
  }
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) && value.every((item) => typeof item === 'string') ? value : [];
  } catch {
    return [];
  }
}
