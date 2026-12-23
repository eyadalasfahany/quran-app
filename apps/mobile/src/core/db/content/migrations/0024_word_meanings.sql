CREATE TABLE `word_meanings` (
	`resource_id` integer NOT NULL,
	`id` integer NOT NULL,
	`verse_id` integer NOT NULL,
	`ordinal` integer NOT NULL,
	`first_verse_id` integer NOT NULL,
	`first_position` integer NOT NULL,
	`last_verse_id` integer NOT NULL,
	`last_position` integer NOT NULL,
	`word` text NOT NULL,
	`meaning` text NOT NULL,
	PRIMARY KEY(`resource_id`, `id`)
);
--> statement-breakpoint
CREATE INDEX `word_meanings_verse_index` ON `word_meanings` (`resource_id`,`verse_id`);