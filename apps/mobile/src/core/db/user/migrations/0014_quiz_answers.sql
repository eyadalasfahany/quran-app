CREATE TABLE `quiz_answers` (
	`id` text PRIMARY KEY NOT NULL,
	`question_key` text NOT NULL,
	`category` text NOT NULL,
	`climb_id` text,
	`chosen` integer NOT NULL,
	`correct` integer NOT NULL,
	`answered_at` integer NOT NULL,
	`date` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `quiz_answers_question_key_idx` ON `quiz_answers` (`question_key`);--> statement-breakpoint
CREATE INDEX `quiz_answers_climb_id_idx` ON `quiz_answers` (`climb_id`);--> statement-breakpoint
CREATE INDEX `quiz_answers_answered_at_idx` ON `quiz_answers` (`answered_at`);