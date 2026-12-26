ALTER TABLE `domain` ADD `forwarding_key_hash` text;--> statement-breakpoint
CREATE UNIQUE INDEX `uidx_domain_forwarding_key_hash` ON `domain` (`forwarding_key_hash`);