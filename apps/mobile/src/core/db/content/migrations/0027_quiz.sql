CREATE TABLE `quiz_categories` (
	`resource_id` integer NOT NULL,
	`id` integer NOT NULL,
	`slug` text NOT NULL,
	`name_ar` text NOT NULL,
	`sort_order` integer NOT NULL,
	PRIMARY KEY(`resource_id`, `id`)
);
--> statement-breakpoint
CREATE TABLE `quiz_options` (
	`resource_id` integer NOT NULL,
	`id` integer NOT NULL,
	`question_id` integer NOT NULL,
	`position` integer NOT NULL,
	`text` text NOT NULL,
	`is_right` integer NOT NULL,
	PRIMARY KEY(`resource_id`, `id`)
);
--> statement-breakpoint
CREATE INDEX `quiz_options_question_index` ON `quiz_options` (`resource_id`,`question_id`);--> statement-breakpoint
CREATE TABLE `quiz_questions` (
	`resource_id` integer NOT NULL,
	`id` integer NOT NULL,
	`question_key` text NOT NULL,
	`category_id` integer NOT NULL,
	`difficulty` integer NOT NULL,
	`text` text NOT NULL,
	`text_search` text NOT NULL,
	`verse_key` text,
	`explanation` text,
	`explanation_source` text,
	PRIMARY KEY(`resource_id`, `id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `quiz_questions_key_unique` ON `quiz_questions` (`resource_id`,`question_key`);--> statement-breakpoint
-- The quiz goes live on the server before the app update, so a stored ETag would answer 304 and hide the new pack.
DELETE FROM `meta` WHERE `key` = 'manifest_etag';
