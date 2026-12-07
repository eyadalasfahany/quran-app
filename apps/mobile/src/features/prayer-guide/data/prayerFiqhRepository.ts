import type { Locale } from '@/core/i18n/locale';
import type { SqlExecutor } from '@/core/db/sql-executor';

import { activePrayerFiqhResourceId } from './prayerFiqhActiveResource';
import { hasPrayerFiqhContent } from './prayerFiqhAvailability';
import { prayerFiqhLocalizedText, prayerFiqhOptionalText } from './prayerFiqhLocale';

export { hasPrayerFiqhContent };

export type PrayerFiqhTopicSummary = {
  slug: string;
  position: number;
  title: string;
  summary: string | null;
};

export type PrayerFiqhReference = {
  position: number;
  label: string;
  quote: string | null;
};

export type PrayerFiqhItem = {
  slug: string;
  kind: string;
  position: number;
  title: string | null;
  body: string;
  references: readonly PrayerFiqhReference[];
  children: readonly PrayerFiqhItem[];
};

export type PrayerFiqhTopicDetail = {
  slug: string;
  title: string;
  summary: string | null;
  items: readonly PrayerFiqhItem[];
};

export type PrayerFiqhItemDetail = PrayerFiqhItem & {
  topicSlug: string;
  topicTitle: string;
};

export function listPrayerFiqhTopics(db: SqlExecutor, locale: Locale): PrayerFiqhTopicSummary[] {
  const resourceId = activePrayerFiqhResourceId(db);
  const rows = db.all<{
    slug: string;
    position: number;
    titleAr: string;
    titleEn: string;
    summaryAr: string | null;
    summaryEn: string | null;
  }>(
    `SELECT slug, position, title_ar AS titleAr, title_en AS titleEn,
            summary_ar AS summaryAr, summary_en AS summaryEn
     FROM prayer_fiqh_topics
     WHERE resource_id = ?
     ORDER BY position ASC`,
    [resourceId],
  );

  return rows.map((row) => ({
    slug: row.slug,
    position: row.position,
    title: prayerFiqhLocalizedText(locale, row.titleAr, row.titleEn),
    summary: prayerFiqhOptionalText(locale, row.summaryAr, row.summaryEn),
  }));
}

export function getPrayerFiqhTopicWithItems(db: SqlExecutor, slug: string, locale: Locale): PrayerFiqhTopicDetail | null {
  const resourceId = activePrayerFiqhResourceId(db);
  const topic = db.get<{
    slug: string;
    id: number;
    titleAr: string;
    titleEn: string;
    summaryAr: string | null;
    summaryEn: string | null;
  }>(
    `SELECT slug, id, title_ar AS titleAr, title_en AS titleEn,
            summary_ar AS summaryAr, summary_en AS summaryEn
     FROM prayer_fiqh_topics
     WHERE resource_id = ? AND slug = ?
     LIMIT 1`,
    [resourceId, slug],
  );
  if (topic === undefined) {
    return null;
  }

  const itemRows = db.all<{
    id: number;
    slug: string;
    position: number;
    kind: string;
    parentItemId: number | null;
    titleAr: string | null;
    titleEn: string | null;
    bodyAr: string;
    bodyEn: string;
  }>(
    `SELECT id, slug, position, kind, parent_item_id AS parentItemId,
            title_ar AS titleAr, title_en AS titleEn, body_ar AS bodyAr, body_en AS bodyEn
     FROM prayer_fiqh_items
     WHERE resource_id = ? AND topic_id = ?
     ORDER BY position ASC`,
    [resourceId, topic.id],
  );

  const referencesByItem = listReferencesByItem(db, resourceId, locale, itemRows.map((row) => row.id));
  const items = buildItemTree(itemRows, referencesByItem, locale);

  return {
    slug: topic.slug,
    title: prayerFiqhLocalizedText(locale, topic.titleAr, topic.titleEn),
    summary: prayerFiqhOptionalText(locale, topic.summaryAr, topic.summaryEn),
    items,
  };
}

export function getPrayerFiqhItem(db: SqlExecutor, slug: string, locale: Locale): PrayerFiqhItemDetail | null {
  const resourceId = activePrayerFiqhResourceId(db);
  const row = db.get<{
    id: number;
    slug: string;
    position: number;
    kind: string;
    titleAr: string | null;
    titleEn: string | null;
    bodyAr: string;
    bodyEn: string;
    topicSlug: string;
    topicTitleAr: string;
    topicTitleEn: string;
  }>(
    `SELECT i.id, i.slug, i.position, i.kind,
            i.title_ar AS titleAr, i.title_en AS titleEn,
            i.body_ar AS bodyAr, i.body_en AS bodyEn,
            t.slug AS topicSlug, t.title_ar AS topicTitleAr, t.title_en AS topicTitleEn
     FROM prayer_fiqh_items i
     JOIN prayer_fiqh_topics t ON t.resource_id = i.resource_id AND t.id = i.topic_id
     WHERE i.resource_id = ? AND i.slug = ?
     LIMIT 1`,
    [resourceId, slug],
  );
  if (row === undefined) {
    return null;
  }

  const references = listReferencesByItem(db, resourceId, locale, [row.id]).get(row.id) ?? [];

  return {
    slug: row.slug,
    kind: row.kind,
    position: row.position,
    title: prayerFiqhOptionalText(locale, row.titleAr, row.titleEn),
    body: prayerFiqhLocalizedText(locale, row.bodyAr, row.bodyEn),
    references,
    children: [],
    topicSlug: row.topicSlug,
    topicTitle: prayerFiqhLocalizedText(locale, row.topicTitleAr, row.topicTitleEn),
  };
}

type RawItemRow = {
  id: number;
  slug: string;
  position: number;
  kind: string;
  parentItemId: number | null;
  titleAr: string | null;
  titleEn: string | null;
  bodyAr: string;
  bodyEn: string;
};

function listReferencesByItem(
  db: SqlExecutor,
  resourceId: number,
  locale: Locale,
  itemIds: readonly number[],
): Map<number, PrayerFiqhReference[]> {
  if (itemIds.length === 0) {
    return new Map();
  }

  const placeholders = itemIds.map(() => '?').join(', ');
  const rows = db.all<{
    itemId: number;
    position: number;
    labelAr: string;
    labelEn: string;
    quoteAr: string | null;
    quoteEn: string | null;
  }>(
    `SELECT item_id AS itemId, position, label_ar AS labelAr, label_en AS labelEn,
            quote_ar AS quoteAr, quote_en AS quoteEn
     FROM prayer_fiqh_references
     WHERE resource_id = ? AND item_id IN (${placeholders})
     ORDER BY item_id ASC, position ASC`,
    [resourceId, ...itemIds],
  );

  const map = new Map<number, PrayerFiqhReference[]>();
  for (const row of rows) {
    const list = map.get(row.itemId) ?? [];
    list.push({
      position: row.position,
      label: prayerFiqhLocalizedText(locale, row.labelAr, row.labelEn),
      quote: prayerFiqhOptionalText(locale, row.quoteAr, row.quoteEn),
    });
    map.set(row.itemId, list);
  }
  return map;
}

function buildItemTree(
  rows: readonly RawItemRow[],
  referencesByItem: ReadonlyMap<number, PrayerFiqhReference[]>,
  locale: Locale,
): PrayerFiqhItem[] {
  const nodes = new Map<number, PrayerFiqhItem>();
  for (const row of rows) {
    nodes.set(row.id, {
      slug: row.slug,
      kind: row.kind,
      position: row.position,
      title: prayerFiqhOptionalText(locale, row.titleAr, row.titleEn),
      body: prayerFiqhLocalizedText(locale, row.bodyAr, row.bodyEn),
      references: referencesByItem.get(row.id) ?? [],
      children: [],
    });
  }

  const roots: PrayerFiqhItem[] = [];
  for (const row of rows) {
    const node = nodes.get(row.id);
    if (node === undefined) {
      continue;
    }
    if (row.parentItemId === null) {
      roots.push(node);
      continue;
    }
    const parent = nodes.get(row.parentItemId);
    if (parent === undefined) {
      roots.push(node);
      continue;
    }
    (parent.children as PrayerFiqhItem[]).push(node);
  }

  return roots;
}