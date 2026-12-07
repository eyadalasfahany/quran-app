import type { SqlExecutor } from '@/core/db/sql-executor';

import {
  FIXTURE_PRAYER_FIQH_BODY_AR,
  FIXTURE_PRAYER_FIQH_BODY_EN,
  FIXTURE_PRAYER_FIQH_REF_LABEL_AR,
  FIXTURE_PRAYER_FIQH_REF_LABEL_EN,
  FIXTURE_PRAYER_FIQH_REF_QUOTE_AR,
  FIXTURE_PRAYER_FIQH_REF_QUOTE_EN,
  FIXTURE_PRAYER_FIQH_SUMMARY_AR,
  FIXTURE_PRAYER_FIQH_SUMMARY_EN,
  FIXTURE_PRAYER_FIQH_TOPIC_AR,
  FIXTURE_PRAYER_FIQH_TOPIC_EN,
} from '../../constants';

const RESOURCE_ID = 9101;

/** Loads one placeholder prayer fiqh topic with an item and reference for local/tests — not production content. */
export function loadPrayerFiqhDevFixtures(db: SqlExecutor): void {
  db.run(
    `INSERT OR REPLACE INTO installed_resources (resource_id, "group", version, sha256, last_checked_at, change_cursor)
     VALUES (?, 'prayer_fiqh', 1, 'fixture', 0, NULL)`,
    [RESOURCE_ID],
  );
  db.run(
    `INSERT INTO prayer_fiqh_topics (resource_id, id, slug, position, title_ar, title_en, summary_ar, summary_en)
     VALUES (?, 1, 'fixture-topic-1', 1, ?, ?, ?, ?)`,
  [RESOURCE_ID, FIXTURE_PRAYER_FIQH_TOPIC_AR, FIXTURE_PRAYER_FIQH_TOPIC_EN, FIXTURE_PRAYER_FIQH_SUMMARY_AR, FIXTURE_PRAYER_FIQH_SUMMARY_EN],
  );
  db.run(
    `INSERT INTO prayer_fiqh_items (resource_id, id, topic_id, slug, position, kind, parent_item_id, title_ar, title_en, body_ar, body_en)
     VALUES (?, 1, 1, 'fixture-item-1', 1, 'note', NULL, ?, ?, ?, ?)`,
    [RESOURCE_ID, FIXTURE_PRAYER_FIQH_TOPIC_AR, FIXTURE_PRAYER_FIQH_TOPIC_EN, FIXTURE_PRAYER_FIQH_BODY_AR, FIXTURE_PRAYER_FIQH_BODY_EN],
  );
  db.run(
    `INSERT INTO prayer_fiqh_items (resource_id, id, topic_id, slug, position, kind, parent_item_id, title_ar, title_en, body_ar, body_en)
     VALUES (?, 2, 1, 'fixture-item-child', 2, 'note', 1, NULL, NULL, ?, ?)`,
    [RESOURCE_ID, FIXTURE_PRAYER_FIQH_BODY_AR, FIXTURE_PRAYER_FIQH_BODY_EN],
  );
  db.run(
    `INSERT INTO prayer_fiqh_references (resource_id, id, item_id, position, label_ar, label_en, quote_ar, quote_en)
     VALUES (?, 1, 1, 1, ?, ?, ?, ?)`,
    [
      RESOURCE_ID,
      FIXTURE_PRAYER_FIQH_REF_LABEL_AR,
      FIXTURE_PRAYER_FIQH_REF_LABEL_EN,
      FIXTURE_PRAYER_FIQH_REF_QUOTE_AR,
      FIXTURE_PRAYER_FIQH_REF_QUOTE_EN,
    ],
  );
}