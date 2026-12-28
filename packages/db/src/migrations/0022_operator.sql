ALTER TABLE `user` ADD `is_operator` integer DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `uidx_user_operator` ON `user` (`is_operator`) WHERE "user"."is_operator" = 1;