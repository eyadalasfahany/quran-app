CREATE TABLE `prayer_fiqh_topics` (
	`resource_id` integer NOT NULL,
	`id` integer NOT NULL,
	`slug` text NOT NULL,
	`position` integer NOT NULL,
	`title_ar` text NOT NULL,
	`title_en` text NOT NULL,
	`summary_ar` text,
	`summary_en` text,
	PRIMARY KEY(`resource_id`, `id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `prayer_fiqh_topics_resource_slug_unique` ON `prayer_fiqh_topics` (`resource_id`,`slug`);--> statement-breakpoint
CREATE UNIQUE INDEX `prayer_fiqh_topics_resource_position_unique` ON `prayer_fiqh_topics` (`resource_id`,`position`);--> statement-breakpoint
CREATE TABLE `prayer_fiqh_items` (
	`resource_id` integer NOT NULL,
	`id` integer NOT NULL,
	`topic_id` integer NOT NULL,
	`slug` text NOT NULL,
	`position` integer NOT NULL,
	`kind` text NOT NULL,
	`parent_item_id` integer,
	`title_ar` text,
	`title_en` text,
	`body_ar` text NOT NULL,
	`body_en` text NOT NULL,
	PRIMARY KEY(`resource_id`, `id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `prayer_fiqh_items_resource_slug_unique` ON `prayer_fiqh_items` (`resource_id`,`slug`);--> statement-breakpoint
CREATE INDEX `prayer_fiqh_items_topic_index` ON `prayer_fiqh_items` (`resource_id`,`topic_id`);--> statement-breakpoint
CREATE TABLE `prayer_fiqh_references` (
	`resource_id` integer NOT NULL,
	`id` integer NOT NULL,
	`item_id` integer NOT NULL,
	`position` integer NOT NULL,
	`label_ar` text NOT NULL,
	`label_en` text NOT NULL,
	`quote_ar` text,
	`quote_en` text,
	PRIMARY KEY(`resource_id`, `id`)
);
--> statement-breakpoint
CREATE INDEX `prayer_fiqh_references_item_index` ON `prayer_fiqh_references` (`resource_id`,`item_id`);