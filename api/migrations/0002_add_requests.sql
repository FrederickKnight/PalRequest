CREATE TABLE `request_passives` (
	`request_id` text NOT NULL,
	`passive_id` text NOT NULL,
	`slot` integer NOT NULL,
	PRIMARY KEY(`request_id`, `passive_id`),
	FOREIGN KEY (`request_id`) REFERENCES `requests`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`passive_id`) REFERENCES `passives`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `request_passives_slot_unique` ON `request_passives` (`request_id`,`slot`);--> statement-breakpoint
CREATE TABLE `requests` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`pal_codename` text NOT NULL,
	`gender` text NOT NULL,
	`note` text NOT NULL,
	`status` text NOT NULL,
	`data_version` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`pal_codename`) REFERENCES `pals`(`codename`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `requests_user_status_idx` ON `requests` (`user_id`,`status`);