CREATE TABLE `muhasaba_days` (
	`date` text NOT NULL,
	`item_key` text NOT NULL,
	`done` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`date`, `item_key`)
);
