DROP INDEX `uidx_account_issuer_account_id`;--> statement-breakpoint
CREATE UNIQUE INDEX `uidx_account_provider_id_account_id` ON `account` (`provider_id`,`account_id`);--> statement-breakpoint
ALTER TABLE `account` DROP COLUMN `issuer`;