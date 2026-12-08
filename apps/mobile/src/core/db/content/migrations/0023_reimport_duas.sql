-- Devices that imported the duas pack with older app code skipped the tables it did not know (Duas v2:
-- dua_sourced_texts, dua_sourced_segments, dua_key_aliases), yet recorded the pack version as installed, so sync
-- answered "unchanged" forever. Version 0 forces the same pack to import in full on the next sync; the current rows
-- stay readable until then. No other group and nothing in user.db is touched.
UPDATE `installed_resources` SET `version` = 0 WHERE `group` = 'duas';--> statement-breakpoint
-- With a stored ETag the manifest answers 304 and no resource is checked.
DELETE FROM `meta` WHERE `key` = 'manifest_etag';
