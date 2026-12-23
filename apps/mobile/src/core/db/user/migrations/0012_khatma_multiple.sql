CREATE TABLE `khatma_reminders` (
	`id` text PRIMARY KEY NOT NULL,
	`plan_id` text NOT NULL,
	`enabled` integer NOT NULL,
	`trigger_type` text NOT NULL,
	`clock_time` text,
	`prayer` text,
	`offset_minutes` integer,
	`notification_ids` text,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `khatma_reminders_plan_id_idx` ON `khatma_reminders` (`plan_id`);--> statement-breakpoint
DROP INDEX `khatma_plans_one_active_idx`;--> statement-breakpoint
ALTER TABLE `khatma_plans` ADD `name` text;--> statement-breakpoint
ALTER TABLE `khatma_plans` ADD `type` text DEFAULT 'tilawah' NOT NULL;--> statement-breakpoint
ALTER TABLE `khatma_plans` ADD `end_verse_id` integer DEFAULT 6236 NOT NULL;