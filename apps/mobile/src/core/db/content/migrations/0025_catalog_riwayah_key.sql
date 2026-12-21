ALTER TABLE `catalog_resources` ADD `riwayah_key` text;--> statement-breakpoint
-- An older cached manifest has no riwayah key, so the next sync must re-read it.
DELETE FROM `meta` WHERE `key` = 'manifest_etag';
