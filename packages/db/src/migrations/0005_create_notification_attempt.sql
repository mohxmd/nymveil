CREATE TABLE `notification_attempt` (
	`id` text PRIMARY KEY NOT NULL,
	`notification_key` text NOT NULL,
	`user_id` text NOT NULL,
	`identity_id` text NOT NULL,
	`destination_id` text NOT NULL,
	`provider` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`attempted_at` integer NOT NULL,
	`completed_at` integer,
	`error_code` text,
	`created_at` integer DEFAULT (unixepoch('subsecond') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsecond') * 1000) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`identity_id`) REFERENCES `identity`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`destination_id`) REFERENCES `destination`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "chk_notification_attempt_status" CHECK("notification_attempt"."status" IN ('pending', 'succeeded', 'failed')),
	CONSTRAINT "chk_notification_attempt_error_code" CHECK("notification_attempt"."error_code" IS NULL OR "notification_attempt"."error_code" IN ('configuration_error', 'provider_rejected', 'provider_rate_limited', 'provider_timeout', 'provider_unavailable', 'transport_error', 'unknown'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uidx_notification_attempt_notification_key` ON `notification_attempt` (`notification_key`);--> statement-breakpoint
CREATE INDEX `idx_notification_attempt_user_id_created_at` ON `notification_attempt` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_notification_attempt_identity_id` ON `notification_attempt` (`identity_id`);--> statement-breakpoint
CREATE INDEX `idx_notification_attempt_destination_id` ON `notification_attempt` (`destination_id`);--> statement-breakpoint
CREATE INDEX `idx_notification_attempt_status_completed_at` ON `notification_attempt` (`status`,`completed_at`,`id`);--> statement-breakpoint
INSERT INTO `notification_attempt` (`id`, `notification_key`, `user_id`, `identity_id`, `destination_id`, `provider`, `status`, `attempted_at`, `completed_at`, `error_code`, `created_at`, `updated_at`)
SELECT `id`, `delivery_key`, `user_id`, `identity_id`, `destination_id`, `provider`, `status`, `attempted_at`, `completed_at`, `error_code`, `created_at`, `updated_at` FROM `delivery_attempt`;
