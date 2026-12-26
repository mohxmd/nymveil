CREATE TABLE `retired_address` (
	`address_hash` text PRIMARY KEY NOT NULL,
	`retired_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `identity` ADD `name_chosen` integer DEFAULT false NOT NULL;