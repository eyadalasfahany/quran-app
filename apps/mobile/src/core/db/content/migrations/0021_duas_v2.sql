CREATE TABLE `dua_key_aliases` (
	`resource_id` integer NOT NULL,
	`old_key` text NOT NULL,
	`new_key` text NOT NULL,
	PRIMARY KEY(`resource_id`, `old_key`)
);
--> statement-breakpoint
CREATE INDEX `dua_key_aliases_new_key_idx` ON `dua_key_aliases` (`resource_id`,`new_key`);--> statement-breakpoint
CREATE TABLE `dua_sourced_segments` (
	`resource_id` integer NOT NULL,
	`item_id` integer NOT NULL,
	`position` integer NOT NULL,
	`kind` text NOT NULL,
	`text_ar` text,
	`quran_surah` integer,
	`quran_verse_from` integer,
	`quran_verse_to` integer,
	`word_from` integer,
	`word_to` integer,
	PRIMARY KEY(`resource_id`, `item_id`, `position`)
);
--> statement-breakpoint
CREATE TABLE `dua_sourced_texts` (
	`resource_id` integer NOT NULL,
	`item_id` integer NOT NULL,
	`origin` text NOT NULL,
	`text_ar` text NOT NULL,
	`instruction_ar` text,
	`text_en` text,
	`reference` text,
	`text_search` text NOT NULL,
	PRIMARY KEY(`resource_id`, `item_id`)
);
--> statement-breakpoint
CREATE INDEX `dua_sourced_texts_origin_idx` ON `dua_sourced_texts` (`resource_id`,`origin`);--> statement-breakpoint
ALTER TABLE `dua_groups` ADD `origin` text;--> statement-breakpoint
ALTER TABLE `dua_groups` ADD `parent_id` integer;--> statement-breakpoint
ALTER TABLE `dua_quran_spans` ADD `word_from` integer;--> statement-breakpoint
ALTER TABLE `dua_quran_spans` ADD `word_to` integer;