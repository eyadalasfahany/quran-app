CREATE TABLE `riwayah_timings` (
	`audio_file_id` integer NOT NULL,
	`ayah` integer NOT NULL,
	`start_ms` integer NOT NULL,
	`end_ms` integer NOT NULL,
	`segments` text,
	PRIMARY KEY(`audio_file_id`, `ayah`)
);
--> statement-breakpoint
ALTER TABLE `recitations` ADD `riwayah_key` text;