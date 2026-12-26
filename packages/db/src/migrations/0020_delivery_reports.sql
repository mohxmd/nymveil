CREATE TABLE `delivery_event` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`problem` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "chk_delivery_event_problem" CHECK("delivery_event"."problem" IN ('bounced', 'failed', 'complained'))
);
--> statement-breakpoint
CREATE INDEX `idx_delivery_event_user_id_created_at` ON `delivery_event` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_delivery_event_created_at` ON `delivery_event` (`created_at`);--> statement-breakpoint
ALTER TABLE `user` ADD `sending_paused_reason` text;--> statement-breakpoint
ALTER TABLE `message` ADD `provider_message_id` text;--> statement-breakpoint
ALTER TABLE `message` ADD `delivery_problem` text;--> statement-breakpoint
CREATE INDEX `idx_message_provider_message_id` ON `message` (`provider_message_id`);