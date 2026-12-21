CREATE TABLE `message` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`identity_id` text NOT NULL,
	`direction` text NOT NULL,
	`dedupe_key` text NOT NULL,
	`rfc_message_id` text,
	`in_reply_to` text,
	`from_address` text NOT NULL,
	`to_addresses` text NOT NULL,
	`subject` text,
	`preview` text,
	`size_bytes` integer NOT NULL,
	`attachment_count` integer DEFAULT 0 NOT NULL,
	`storage_key` text NOT NULL,
	`read_at` integer,
	`expires_at` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsecond') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsecond') * 1000) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`identity_id`) REFERENCES `identity`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "chk_message_direction" CHECK("message"."direction" IN ('inbound', 'outbound'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uidx_message_dedupe_key` ON `message` (`dedupe_key`);--> statement-breakpoint
CREATE INDEX `idx_message_identity_id_created_at` ON `message` (`identity_id`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `idx_message_user_id_created_at` ON `message` (`user_id`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `idx_message_expires_at` ON `message` (`expires_at`,`id`);--> statement-breakpoint
UPDATE `destination` SET `provider` = 'inbox' WHERE `provider` = 'dashboard';--> statement-breakpoint
-- Users could create several dashboard destinations; keep each user's oldest and move links onto it.
INSERT OR IGNORE INTO `identity_destination` (`identity_id`, `destination_id`, `created_at`)
SELECT `link`.`identity_id`, `keep`.`id`, `link`.`created_at`
FROM `identity_destination` AS `link`
JOIN `destination` AS `dup` ON `dup`.`id` = `link`.`destination_id` AND `dup`.`provider` = 'inbox'
JOIN `destination` AS `keep` ON `keep`.`id` = (
	SELECT `d`.`id` FROM `destination` AS `d`
	WHERE `d`.`user_id` = `dup`.`user_id` AND `d`.`provider` = 'inbox'
	ORDER BY `d`.`created_at`, `d`.`id` LIMIT 1
)
WHERE `keep`.`id` <> `dup`.`id`;--> statement-breakpoint
DELETE FROM `destination`
WHERE `provider` = 'inbox' AND `id` <> (
	SELECT `d`.`id` FROM `destination` AS `d`
	WHERE `d`.`user_id` = `destination`.`user_id` AND `d`.`provider` = 'inbox'
	ORDER BY `d`.`created_at`, `d`.`id` LIMIT 1
);--> statement-breakpoint
CREATE UNIQUE INDEX `uidx_destination_user_id_inbox` ON `destination` (`user_id`) WHERE "destination"."provider" = 'inbox';