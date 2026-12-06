CREATE TABLE `fiqh_conversation` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `fiqh_turns` (
	`id` text PRIMARY KEY NOT NULL,
	`conversation_id` text NOT NULL,
	`seq` integer NOT NULL,
	`question` text NOT NULL,
	`answer_payload` text,
	`reply` text,
	`error_kind` text,
	`status` text NOT NULL,
	`summary_outcome` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `fiqh_turns_conversation_seq_idx` ON `fiqh_turns` (`conversation_id`,`seq`);