-- revisions are rebuilt from git rather than migrated: `ref` has no sensible value for
-- existing rows, and they hold duplicates (one per branch) that the new unique index rejects.
-- re-ingest after applying this (see the plan's phase 4).
DELETE FROM `rfd_revision_label`;--> statement-breakpoint
DELETE FROM `rfd_revision_author`;--> statement-breakpoint
DELETE FROM `rfd_revision`;--> statement-breakpoint
DELETE FROM `rfd`;--> statement-breakpoint
DROP INDEX `rfd_revision_sha_idx`;--> statement-breakpoint
ALTER TABLE `rfd_revision` ADD `ref` text NOT NULL;--> statement-breakpoint
CREATE INDEX `rfd_revision_ref_idx` ON `rfd_revision` (`ref`);--> statement-breakpoint
CREATE UNIQUE INDEX `rfd_revision_sha_idx` ON `rfd_revision` (`rfd_id`,`sha`);--> statement-breakpoint
ALTER TABLE `rfd_revision` DROP COLUMN `branch`;--> statement-breakpoint
ALTER TABLE `rfd_revision` DROP COLUMN `on_default_branch`;