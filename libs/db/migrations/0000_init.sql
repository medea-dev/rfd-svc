CREATE TABLE `rfd` (
	`id` text PRIMARY KEY NOT NULL,
	`number` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rfd_number_idx` ON `rfd` (`number`);--> statement-breakpoint
CREATE TABLE `rfd_revision` (
	`id` text PRIMARY KEY NOT NULL,
	`rfd_id` text NOT NULL,
	`branch` text NOT NULL,
	`on_default_branch` integer DEFAULT false NOT NULL,
	`title` text,
	`state` text,
	`discussion` text,
	`authors` text,
	`content` text NOT NULL,
	`document` text,
	`sha` text NOT NULL,
	`commit_sha` text NOT NULL,
	`committed_at` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`rfd_id`) REFERENCES `rfd`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rfd_revision_sha_idx` ON `rfd_revision` (`rfd_id`,`branch`,`sha`);--> statement-breakpoint
CREATE TABLE `rfd_revision_author` (
	`revision_id` text NOT NULL,
	`position` integer NOT NULL,
	`name` text NOT NULL,
	`email` text,
	PRIMARY KEY(`revision_id`, `position`),
	FOREIGN KEY (`revision_id`) REFERENCES `rfd_revision`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `rfd_revision_author_name_idx` ON `rfd_revision_author` (`name`);--> statement-breakpoint
CREATE INDEX `rfd_revision_author_email_idx` ON `rfd_revision_author` (`email`);--> statement-breakpoint
CREATE TABLE `rfd_revision_label` (
	`revision_id` text NOT NULL,
	`label` text NOT NULL,
	PRIMARY KEY(`revision_id`, `label`),
	FOREIGN KEY (`revision_id`) REFERENCES `rfd_revision`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `rfd_revision_label_label_idx` ON `rfd_revision_label` (`label`);