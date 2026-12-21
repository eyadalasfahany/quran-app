import type { SqlExecutor } from '@/core/db/sql-executor';

const RECITATION_GROUP = 'chapter_recitations';

export type CatalogReciter = {
  resourceId: number;
  name: string | null;
  nameAr: string | null;
  installed: boolean;
  packSizeBytes: number;
  hasTimings: boolean;
  hasWordSegments: boolean;
  isDefault: boolean;
  /** QF's recitation style ("Murattal", "Mujawwad", "Muallim"), or null when there is none. */
  style: string | null;
  /** The riwayah key from the catalogue ('hafs' for Hafs recitations), or null. */
  riwayahKey: string | null;
  /** Audio files in the installed pack (114 for a full recitation); 0 when not installed. */
  audioFileCount: number;
};

type RecitationStatus = { hasTimings: boolean; hasWordSegments: boolean; style: string | null };

/**
 * Every recitation the device knows: the catalogue, plus installed recitations the catalogue doesn't list
 * (installs from before it existed, which have no pack size). Sorted by resource id.
 * Timings and word segments exist only after the pack is installed, so they are false otherwise.
 * The style is the installed recitation's when the pack is installed, else the catalogue's.
 */
export function listReciters(db: SqlExecutor): CatalogReciter[] {
  const installed = db.all<{ resourceId: number; name: string | null; nameAr: string | null }>(
    `SELECT resource_id AS resourceId, name, name_ar AS nameAr
     FROM installed_resources
     WHERE "group" = ?`,
    [RECITATION_GROUP],
  );
  const installedIds = new Set(installed.map((row) => row.resourceId));
  const status = recitationStatus(db);
  const audioCounts = audioFileCounts(db);

  const catalogue = db
    .all<{
      resourceId: number;
      name: string | null;
      nameAr: string | null;
      packSizeBytes: number;
      isDefault: number;
      style: string | null;
      riwayahKey: string | null;
    }>(
      `SELECT resource_id AS resourceId, name, name_ar AS nameAr, pack_size_bytes AS packSizeBytes, is_default AS isDefault, style, riwayah_key AS riwayahKey
       FROM catalog_resources
       WHERE "group" = ?
       ORDER BY resource_id`,
      [RECITATION_GROUP],
    )
    .map((row) => {
      const isInstalled = installedIds.has(row.resourceId);
      const state = isInstalled ? status.get(row.resourceId) : undefined;
      return {
        resourceId: row.resourceId,
        name: row.name,
        nameAr: row.nameAr,
        installed: isInstalled,
        packSizeBytes: row.packSizeBytes,
        hasTimings: state?.hasTimings ?? false,
        hasWordSegments: state?.hasWordSegments ?? false,
        isDefault: row.isDefault === 1,
        style: state === undefined ? row.style : state.style,
        riwayahKey: row.riwayahKey,
        audioFileCount: isInstalled ? (audioCounts.get(row.resourceId) ?? 0) : 0,
      };
    });

  const catalogueIds = new Set(catalogue.map((reciter) => reciter.resourceId));
  const unlisted = installed
    .filter((row) => !catalogueIds.has(row.resourceId))
    .map((row) => {
      const state = status.get(row.resourceId);
      return {
        resourceId: row.resourceId,
        name: row.name,
        nameAr: row.nameAr,
        installed: true,
        packSizeBytes: 0,
        hasTimings: state?.hasTimings ?? false,
        hasWordSegments: state?.hasWordSegments ?? false,
        isDefault: false,
        style: state?.style ?? null,
        riwayahKey: null,
        audioFileCount: audioCounts.get(row.resourceId) ?? 0,
      };
    });

  return [...catalogue, ...unlisted].sort((a, b) => a.resourceId - b.resourceId);
}

/** The `recitations.id` that `chapter_audio_files.recitation_id` points at, for an installed resource. */
export function recitationIdForResource(db: SqlExecutor, resourceId: number): number | undefined {
  return db.get<{ id: number }>('SELECT id FROM recitations WHERE resource_id = ?', [resourceId])?.id;
}

/** Audio files per installed resource, from one query (the Listen tab needs it for every row). */
function audioFileCounts(db: SqlExecutor): Map<number, number> {
  const rows = db.all<{ resourceId: number; count: number }>(
    `SELECT recitations.resource_id AS resourceId, COUNT(*) AS count
     FROM chapter_audio_files
     JOIN recitations ON recitations.id = chapter_audio_files.recitation_id
     GROUP BY recitations.resource_id`,
  );
  return new Map(rows.map((row) => [row.resourceId, row.count]));
}

function recitationStatus(db: SqlExecutor): Map<number, RecitationStatus> {
  const rows = db.all<{ resourceId: number; hasWordSegments: number; hasTimings: number; style: string | null }>(
    `SELECT
       resource_id AS resourceId,
       has_word_segments AS hasWordSegments,
       style,
       EXISTS (
         SELECT 1
         FROM chapter_audio_files
         WHERE chapter_audio_files.recitation_id = recitations.id
           AND (
             EXISTS (SELECT 1 FROM recitation_timings WHERE recitation_timings.audio_file_id = chapter_audio_files.id)
             OR EXISTS (SELECT 1 FROM riwayah_timings WHERE riwayah_timings.audio_file_id = chapter_audio_files.id)
           )
       ) AS hasTimings
     FROM recitations`,
  );
  return new Map(
    rows.map((row) => [
      row.resourceId,
      { hasTimings: row.hasTimings === 1, hasWordSegments: row.hasWordSegments === 1, style: row.style },
    ]),
  );
}

/** The recitation style QF sends for a resource ("Murattal", "Mujawwad", "Muallim"), or null when none is stored. */
export function recitationStyle(db: SqlExecutor, resourceId: number): string | null {
  const row = db.get<{ style: string | null }>('SELECT style FROM recitations WHERE resource_id = ?', [resourceId]);
  return row?.style ?? null;
}

/** The riwayah key of a catalogue reciter (step 9), or null when the reciter or its key is absent. */
export function catalogRiwayahKey(db: SqlExecutor, resourceId: number): string | null {
  const row = db.get<{ riwayahKey: string | null }>(
    'SELECT riwayah_key AS riwayahKey FROM catalog_resources WHERE "group" = ? AND resource_id = ?',
    [RECITATION_GROUP, resourceId],
  );
  return row?.riwayahKey ?? null;
}
