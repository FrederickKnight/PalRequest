CREATE TABLE `meta` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `pals` (
	`codename` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`paldeck_no` text NOT NULL,
	`element1` text,
	`element2` text,
	`combi_rank` integer NOT NULL,
	`innate_passive_ids` text NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`data_version` text NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `passives` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`description` text NOT NULL,
	`rank` integer NOT NULL,
	`availability` text NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`data_version` text NOT NULL,
	`updated_at` integer NOT NULL
);
