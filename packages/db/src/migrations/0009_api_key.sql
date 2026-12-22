CREATE TABLE `api_key` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`start` text NOT NULL,
	`key_hash` text NOT NULL,
	`scope` text NOT NULL,
	`expires_at` integer,
	`last_used_at` integer,
	`created_at` integer DEFAULT (unixepoch('subsecond') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsecond') * 1000) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "chk_api_key_scope" CHECK("api_key"."scope" IN ('all', 'own'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uidx_api_key_key_hash` ON `api_key` (`key_hash`);--> statement-breakpoint
CREATE INDEX `idx_api_key_user_id_created_at` ON `api_key` (`user_id`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `idx_api_key_expires_at` ON `api_key` (`expires_at`);--> statement-breakpoint
-- drizzle-kit omits ON DELETE for added columns; without it deleting a key fails.
ALTER TABLE `identity` ADD `created_by_api_key_id` text REFERENCES api_key(id) ON DELETE SET NULL;--> statement-breakpoint
CREATE INDEX `idx_identity_created_by_api_key_id` ON `identity` (`created_by_api_key_id`);