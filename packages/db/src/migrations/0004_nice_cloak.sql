PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_delivery_attempt` (
	`id` text PRIMARY KEY NOT NULL,
	`delivery_key` text NOT NULL,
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
	CONSTRAINT "chk_delivery_attempt_status" CHECK("__new_delivery_attempt"."status" IN ('pending', 'succeeded', 'failed')),
	CONSTRAINT "chk_delivery_attempt_error_code" CHECK("__new_delivery_attempt"."error_code" IS NULL OR "__new_delivery_attempt"."error_code" IN ('configuration_error', 'provider_rejected', 'provider_rate_limited', 'provider_timeout', 'provider_unavailable', 'transport_error', 'unknown'))
);
--> statement-breakpoint
INSERT INTO `__new_delivery_attempt`("id", "delivery_key", "user_id", "identity_id", "destination_id", "provider", "status", "attempted_at", "completed_at", "error_code", "created_at", "updated_at") SELECT "id", "delivery_key", "user_id", "identity_id", "destination_id", "provider", "status", "attempted_at", "completed_at", "error_code", "created_at", "updated_at" FROM `delivery_attempt`;--> statement-breakpoint
DROP TABLE `delivery_attempt`;--> statement-breakpoint
ALTER TABLE `__new_delivery_attempt` RENAME TO `delivery_attempt`;--> statement-breakpoint
CREATE UNIQUE INDEX `uidx_delivery_attempt_delivery_key` ON `delivery_attempt` (`delivery_key`);--> statement-breakpoint
CREATE INDEX `idx_delivery_attempt_user_id_created_at` ON `delivery_attempt` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_delivery_attempt_identity_id` ON `delivery_attempt` (`identity_id`);--> statement-breakpoint
CREATE INDEX `idx_delivery_attempt_destination_id` ON `delivery_attempt` (`destination_id`);--> statement-breakpoint
CREATE INDEX `idx_delivery_attempt_status_completed_at` ON `delivery_attempt` (`status`,`completed_at`,`id`);--> statement-breakpoint
CREATE TABLE `__new_destination` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`provider` text NOT NULL,
	`label` text NOT NULL,
	`target_ref` text,
	`enabled` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsecond') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsecond') * 1000) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "chk_destination_provider_nonempty" CHECK(length(trim("__new_destination"."provider")) > 0)
);
--> statement-breakpoint
INSERT INTO `__new_destination`("id", "user_id", "provider", "label", "target_ref", "enabled", "created_at", "updated_at") SELECT "id", "user_id", "provider", "label", "target_ref", "enabled", "created_at", "updated_at" FROM `destination`;--> statement-breakpoint
DROP TABLE `destination`;--> statement-breakpoint
ALTER TABLE `__new_destination` RENAME TO `destination`;--> statement-breakpoint
CREATE INDEX `idx_destination_user_id_created_at` ON `destination` (`user_id`,`created_at`,`id`);--> statement-breakpoint
CREATE TABLE `__new_domain` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`hostname` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`verification_token_hash` text,
	`verified_at` integer,
	`created_at` integer DEFAULT (unixepoch('subsecond') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsecond') * 1000) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "chk_domain_status" CHECK("__new_domain"."status" IN ('pending', 'verified', 'revoked'))
);
--> statement-breakpoint
INSERT INTO `__new_domain`("id", "user_id", "hostname", "status", "verification_token_hash", "verified_at", "created_at", "updated_at") SELECT "id", "user_id", "hostname", "status", "verification_token_hash", "verified_at", "created_at", "updated_at" FROM `domain`;--> statement-breakpoint
DROP TABLE `domain`;--> statement-breakpoint
ALTER TABLE `__new_domain` RENAME TO `domain`;--> statement-breakpoint
CREATE UNIQUE INDEX `uidx_domain_hostname` ON `domain` (`hostname`);--> statement-breakpoint
CREATE INDEX `idx_domain_user_id_hostname` ON `domain` (`user_id`,`hostname`,`id`);--> statement-breakpoint
CREATE INDEX `idx_domain_status` ON `domain` (`status`);--> statement-breakpoint
CREATE TABLE `__new_identity` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`domain_id` text NOT NULL,
	`local_part` text NOT NULL,
	`address` text NOT NULL,
	`label` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`expires_at` integer,
	`torched_at` integer,
	`created_at` integer DEFAULT (unixepoch('subsecond') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsecond') * 1000) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`domain_id`) REFERENCES `domain`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "chk_identity_status" CHECK("__new_identity"."status" IN ('active', 'expired', 'torched')),
	CONSTRAINT "chk_identity_torched_at" CHECK("__new_identity"."status" != 'torched' OR "__new_identity"."torched_at" IS NOT NULL)
);
--> statement-breakpoint
INSERT INTO `__new_identity`("id", "user_id", "domain_id", "local_part", "address", "label", "status", "expires_at", "torched_at", "created_at", "updated_at") SELECT "id", "user_id", "domain_id", "local_part", "address", "label", "status", "expires_at", "torched_at", "created_at", "updated_at" FROM `identity`;--> statement-breakpoint
DROP TABLE `identity`;--> statement-breakpoint
ALTER TABLE `__new_identity` RENAME TO `identity`;--> statement-breakpoint
CREATE UNIQUE INDEX `uidx_identity_address` ON `identity` (`address`);--> statement-breakpoint
CREATE UNIQUE INDEX `uidx_identity_domain_id_local_part` ON `identity` (`domain_id`,`local_part`);--> statement-breakpoint
CREATE INDEX `idx_identity_user_id_created_at` ON `identity` (`user_id`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `idx_identity_domain_id` ON `identity` (`domain_id`);--> statement-breakpoint
CREATE INDEX `idx_identity_status_expires_at` ON `identity` (`status`,`expires_at`);--> statement-breakpoint
CREATE INDEX `idx_identity_destination_destination_id` ON `identity_destination` (`destination_id`);--> statement-breakpoint
PRAGMA foreign_keys=ON;