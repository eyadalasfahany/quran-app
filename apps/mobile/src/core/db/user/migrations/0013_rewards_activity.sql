CREATE TABLE `activity_days` (
	`date` text NOT NULL,
	`metric` text NOT NULL,
	`value` integer DEFAULT 0 NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`date`, `metric`)
);
--> statement-breakpoint
CREATE INDEX `activity_days_metric_idx` ON `activity_days` (`metric`);--> statement-breakpoint
CREATE TABLE `badges_earned` (
	`badge_id` text PRIMARY KEY NOT NULL,
	`earned_at` integer NOT NULL,
	`celebrated` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `read_pages` (
	`page` integer PRIMARY KEY NOT NULL,
	`first_read_at` integer NOT NULL,
	`times_read` integer NOT NULL,
	`last_read_date` text NOT NULL
);
